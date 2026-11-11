(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,62519,e=>{e.v(t=>Promise.all(["static/chunks/1vr_ziim0x3kz.js"].map(t=>e.l(t))).then(()=>t(26018)))},17227,e=>{e.v(t=>Promise.all(["static/chunks/0fhrpba4ra537.js"].map(t=>e.l(t))).then(()=>t(38995)))},58335,e=>{e.v(t=>Promise.all(["static/chunks/2vp4vp8ad7dz7.js","static/chunks/1nqfn24tj5hu7.js"].map(t=>e.l(t))).then(()=>t(61211)))},18220,e=>{e.v(t=>Promise.all(["static/chunks/0yffuuksv49sb.js","static/chunks/1nqfn24tj5hu7.js"].map(t=>e.l(t))).then(()=>t(21830)))},19173,e=>{e.v(t=>Promise.all(["static/chunks/23s7q-4n40uhn.js"].map(t=>e.l(t))).then(()=>t(41404)))},20554,e=>{e.v(t=>Promise.all(["static/chunks/2e751il44cve2.js"].map(t=>e.l(t))).then(()=>t(99077)))},1486,e=>{e.v(t=>Promise.all(["static/chunks/29z5p5g_gl78w.js"].map(t=>e.l(t))).then(()=>t(26176)))},48911,e=>{e.v(t=>Promise.all(["static/chunks/3zm1qjlbu6e9c.js"].map(t=>e.l(t))).then(()=>t(67139)))},48658,e=>{e.v(t=>Promise.all(["static/chunks/0f2rvkui0_iym.js"].map(t=>e.l(t))).then(()=>t(31862)))},24470,e=>{e.v(t=>Promise.all(["static/chunks/3_8idhsxady94.js"].map(t=>e.l(t))).then(()=>t(3456)))},57150,e=>{e.v(t=>Promise.all(["static/chunks/0q6m729boh9q1.js"].map(t=>e.l(t))).then(()=>t(43556)))},80215,e=>{e.v(t=>Promise.all(["static/chunks/075pp49a2euia.js"].map(t=>e.l(t))).then(()=>t(30355)))},49092,e=>{e.v(t=>Promise.all(["static/chunks/2p76exrrx3qh2.js"].map(t=>e.l(t))).then(()=>t(99244)))},45861,e=>{e.v(t=>Promise.all(["static/chunks/0zc6hx1bx6f31.js"].map(t=>e.l(t))).then(()=>t(9871)))},2457,e=>{e.v(t=>Promise.all(["static/chunks/3ho-dir199a-6.js"].map(t=>e.l(t))).then(()=>t(87547)))},90756,e=>{e.v(t=>Promise.all(["static/chunks/0akoac32co127.js"].map(t=>e.l(t))).then(()=>t(11676)))},39509,e=>{e.v(t=>Promise.all(["static/chunks/2sd12f8nazee1.js"].map(t=>e.l(t))).then(()=>t(48475)))},69134,e=>{"use strict";let t=`---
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
`;e.s(["N",0,"00000000-0000-4000-8000-000000000003","z",0,t,"h",0,"내장 skill-creator 스킬을 사용해 새로운 스킬을 만들고 개인 스킬 목록에 등록해 주세요.\n\n만들고 싶은 스킬: "])}]);