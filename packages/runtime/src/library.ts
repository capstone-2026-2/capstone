import { randomUUID } from 'node:crypto';
import {
  S3Client,
  CreateBucketCommand,
  HeadBucketCommand,
  GetBucketVersioningCommand,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  type BucketLocationConstraint,
} from '@aws-sdk/client-s3';
import { libraryFilename, type LibrarySyncState } from '@workspace/contracts';
import type { Config } from '@workspace/contracts/config';
import { AppError, type ErrorReporter } from '@workspace/contracts/errors';
import { LibraryRepository } from '@workspace/persistence/library';
import type { Repository } from '@workspace/persistence/repository';
import type { OpenShell, SandboxSession } from '@workspace/sandbox';

export class LibraryLock {
  private line: Promise<unknown> = Promise.resolve();
  run<T>(work: () => Promise<T>): Promise<T> {
    const result = this.line.catch(() => undefined).then(work);
    this.line = result;
    return result;
  }
  settled() {
    return this.line.catch(() => undefined);
  }
}
export class LibraryService {
  readonly database: LibraryRepository;
  private client: S3Client;
  constructor(
    repository: Repository,
    private sandbox: OpenShell,
    private config: Config,
    private errors: ErrorReporter,
    private lock = new LibraryLock(),
  ) {
    this.database = new LibraryRepository(repository);
    this.client = new S3Client({
      endpoint: config.S3_ENDPOINT,
      region: config.S3_REGION,
      forcePathStyle: true,
      credentials: { accessKeyId: config.S3_ACCESS_KEY, secretAccessKey: config.S3_SECRET_KEY },
      maxAttempts: 2,
      requestHandler: { requestTimeout: 60_000, connectionTimeout: 10_000 },
    });
  }
  exclusive<T>(work: () => Promise<T>): Promise<T> {
    return this.lock.run(work);
  }
  async initialize() {
    if (!this.config.S3_ACCESS_KEY || !this.config.S3_SECRET_KEY)
      throw new AppError(
        503,
        'storage_configuration',
        'S3_ACCESS_KEY와 S3_SECRET_KEY를 설정하십시오.',
      );
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.config.S3_BUCKET }));
    } catch (error) {
      if (!(
        error &&
        typeof error === 'object' &&
        '$metadata' in error &&
        (error.$metadata as { httpStatusCode?: number }).httpStatusCode === 404
      ))
        throw error;
      await this.client.send(
        new CreateBucketCommand({
          Bucket: this.config.S3_BUCKET,
          ...(this.config.S3_REGION !== 'us-east-1'
            ? {
                CreateBucketConfiguration: {
                  LocationConstraint: this.config.S3_REGION as BucketLocationConstraint,
                },
              }
            : {}),
        }),
      );
    }
    const versioning = await this.client.send(
      new GetBucketVersioningCommand({ Bucket: this.config.S3_BUCKET }),
    );
    if (versioning.Status)
      throw new AppError(
        503,
        'storage_versioning_enabled',
        '이전 버전을 보관하지 않는 전용 S3 버킷을 사용하십시오. 기존 버킷의 버전 관리를 자동 변경하지 않습니다.',
      );
    await this.collect();
  }
  async collect() {
    for (const object of await this.database.garbage()) {
      try {
        await this.client.send(
          new DeleteObjectCommand({ Bucket: this.config.S3_BUCKET, Key: object.key }),
        );
        await this.database.forgetObject(object.key);
      } catch (error) {
        this.errors.report(error, { event: 'library_cleanup_failed' });
      }
    }
  }
  async read(key: string, limit: number): Promise<Buffer> {
    const response = await this.client.send(
      new GetObjectCommand({ Bucket: this.config.S3_BUCKET, Key: key }),
    );
    if (!response.Body) throw new Error('Object has no body');
    const parts: Buffer[] = [];
    let size = 0;
    try {
      for await (const part of response.Body as AsyncIterable<Uint8Array>) {
        size += part.length;
        if (size > limit)
          throw new AppError(413, 'file_too_large', '파일 크기 제한을 초과했습니다.');
        parts.push(Buffer.from(part));
      }
      return Buffer.concat(parts);
    } finally {
      const body = response.Body as { destroy?: () => void };
      body.destroy?.();
    }
  }
  save(projectId: string | null, name: string, data: Buffer, replace: boolean) {
    return this.exclusive(async () => {
      if (projectId) await this.database.ownedProject(projectId);
      name = libraryFilename.parse(name);
      if (data.length > this.config.UPLOAD_MAX_BYTES)
        throw new AppError(413, 'file_too_large', '파일 크기 제한을 초과했습니다.');
      const files = await this.database.files(projectId);
      const existing = files.some((file) => file.name === name);
      if (existing && !replace)
        throw new AppError(
          409,
          'file_exists',
          '같은 이름의 자료가 있습니다. 교체하거나 다른 이름으로 추가하십시오.',
        );
      if (!existing && files.length >= 2000)
        throw new AppError(409, 'library_full', '자료는 범위별로 2,000개까지 보관합니다.');
      const key = `${this.database.repository.ownerId}/${randomUUID()}`;
      await this.database.registerObject(key);
      try {
        await this.client.send(
          new PutObjectCommand({
            Bucket: this.config.S3_BUCKET,
            Key: key,
            Body: data,
            ContentType: 'application/octet-stream',
          }),
        );
        await this.database.save(projectId, name, key, data.length, replace);
      } finally {
        await this.collect();
      }
      return { ok: true as const };
    });
  }
  deleteFile(id: string) {
    return this.exclusive(async () => {
      await this.database.deleteFile(id);
      await this.collect();
      return { ok: true as const };
    });
  }
  sync(bound: SandboxSession) {
    return this.exclusive(async () => {
      const session = await this.database.repository.owned(bound.id);
      const token = await this.database.versions(session.projectId);
      const previous = session.libraryState;
      if (previous && !previous.dirty && previous.token === token) return;
      const common = await this.database.files(null);
      const project = session.projectId ? await this.database.files(session.projectId) : [];
      const files = [
        ...common.map((file) => ({ ...file, path: `common/${file.name}` })),
        ...project.map((file) => ({ ...file, path: `project/${file.name}` })),
      ];
      const entries = Object.fromEntries(files.map((file) => [file.path, file.objectKey]));
      const journal: LibrarySyncState = {
        token,
        dirty: true,
        entries: { ...previous?.entries, ...entries },
      };
      await this.database.syncState(session.id, journal);
      await this.sandbox.prepareLibrary(bound);
      for (const path of Object.keys(previous?.entries ?? {})) {
        if (!Object.hasOwn(entries, path)) await this.sandbox.removeLibraryFile(bound, path);
      }
      for (const file of files) {
        if (!previous?.dirty && previous?.entries[file.path] === file.objectKey) continue;
        const data = await this.read(file.objectKey, this.config.UPLOAD_MAX_BYTES);
        await this.sandbox.installLibraryFile(bound, file.path, data);
      }
      await this.database.syncState(session.id, { token, dirty: false, entries });
      await this.database.repository.event(session.id, 'files.changed', {});
    });
  }
  async close() {
    await this.lock.settled();
    this.client.destroy();
  }
}
