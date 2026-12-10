"""Local tests of file helper using a temporary fixture root, not actual microVM isolation."""
import base64
import importlib.util
import pathlib
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('workspace_files', pathlib.Path(__file__).resolve().parents[1] / 'deploy/sandbox/workspace-files.py')
files = importlib.util.module_from_spec(spec)
spec.loader.exec_module(files)

class FileTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = pathlib.Path(self.temp.name)
        files.ROOT = str(self.root)
        (self.root / 'work').mkdir()
        (self.root / 'work/sample.txt').write_text('fixture')
        (self.root / 'work/link').symlink_to('/etc/passwd')
        (self.root / 'directory-link').symlink_to('/tmp', target_is_directory=True)
    def tearDown(self): self.temp.cleanup()
    def test_path_traversal(self):
        for value in ['/outside', files.ROOT+'/work/../secret',files.ROOT+'/work//a',files.ROOT+'/work/a\\b']:
            with self.assertRaises(ValueError): files.components(value)
    def test_regular_file_and_size(self):
        self.assertEqual(base64.b64decode(files.read_file(['work','sample.txt'],100)['data']),b'fixture')
        with self.assertRaises(ValueError): files.read_file(['work','sample.txt'],1)
    def test_symlink_rejected(self):
        with self.assertRaises(OSError): files.read_file(['work','link'],1000)
        with self.assertRaises(OSError): files.list_files(['directory-link'])
    def test_no_overwrite_unless_explicit(self):
        source=self.root/'source';source.write_text('new')
        with self.assertRaises(FileExistsError): files.upload_file(['work','sample.txt'],str(source),100)
        self.assertEqual((self.root/'work/sample.txt').read_text(),'fixture')
        files.upload_file(['work','sample.txt'],str(source),100,replace=True)
        self.assertEqual((self.root/'work/sample.txt').read_text(),'new')

if __name__=='__main__': unittest.main(verbosity=2)
