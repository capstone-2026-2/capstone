export const SKILL_CREATOR_ID = '00000000-0000-4000-8000-000000000003';
export const skillCreatorPrompt =
  '내장 skill-creator 스킬을 사용해 새로운 스킬을 만들고 개인 스킬 목록에 등록해 주세요.\n\n만들고 싶은 스킬: ';
export const skillCreatorMarkdown = `---
name: skill-creator
description: Turns a user request into a reusable skill folder and registers it in the personal skill list.
---

# Skill creation

Create a skill that repeats the task the user wants.
If the purpose, input, or output is unclear, ask for what you need first.
Once you understand what the user needs, write the files.

1. Create a dedicated folder for the new skill under /workspace/work.
2. Write a UTF-8 SKILL.md at the top level of the folder.
3. Write name and description in the YAML front matter. Make the name at most 64 characters of letters, digits, underscores, and hyphens.
4. In the body, write when to apply the skill, the input, the work steps, the output format, and the checks. Keep the instructions short and clear.
5. Add only the helper documents and scripts that are needed. Write reference paths relative to the skill folder.
6. Limit the skill to 64 files and 512 KiB in total. Do not include symbolic links or secrets.
7. Check the files you wrote and the reference paths. If you did not actually verify them, do not say you did.
8. Pass the absolute path of the finished folder to the register_skill tool to register it as a personal skill.
9. After confirming the registration succeeded, explain the skill name, its purpose, and how to use it. If the tool fails, do not say the registration is complete.

Do not overwrite an existing skill. If the name is taken, agree on another name with the user.
The user chooses shared publishing in the settings screen.
`;
