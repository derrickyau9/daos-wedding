import { useEffect, useRef, useState } from 'react';
import './remix.css';

const repository = 'https://github.com/derrickyau9/daos-wedding';
const prompts = {
  zh: `请用 DaOS Wedding 帮我制作一份可以收回执的婚礼请柬。模板仓库 ${repository} 。先把它克隆或下载到新目录，阅读 README.md 和 AGENTS.md，用 Node.js 24 运行 npm ci 和 npm run preview，给我看样例。一次问齐缺少的新人称呼、婚期、场地、照片和风格偏好。用 npm run init 生成 private/invitation.json，只用我授权的图片，按手机和桌面构图调整焦点、配色和中英文排版。不编造经历。保留 3D 花园、Material 回执和 SQLite 数据库。运行 npm run check，用临时库验证双人回复并给我手机和桌面预览。不得提交私照、配置或宾客数据，发布前等我确认。`,
  en: `Build my wedding invitation with DaOS Wedding from ${repository} . Clone or download it into a new directory. Read README.md and AGENTS.md, then use Node.js 24, npm ci and npm run preview to show the demo. Ask once for any missing names, date, venue, photos and style preferences. Run npm run init to create private/invitation.json. Use only photos I approve. Art-direct focal points, colors and bilingual typography for mobile and desktop. Never invent our story. Keep the 3D garden, Material RSVP and SQLite database. Run npm run check, test a two-guest reply on a temporary database and show both previews. Keep personal photos, config and guest data out of Git. Wait for approval before publishing.`,
};

export default function MakeYours({lang}) {
  const en = lang === 'en';
  const [state, setState] = useState('ready');
  const manual = useRef(null);
  const text = prompts[en ? 'en' : 'zh'];

  useEffect(() => {
    if (state === 'manual') {
      manual.current?.focus();
      manual.current?.select();
    }
    if (state !== 'done') return;
    const timer = setTimeout(() => setState('ready'), 5000);
    return () => clearTimeout(timer);
  }, [state, en]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState('done');
    } catch {
      // Older embedded browsers may only support copying from a selection.
      const field = document.createElement('textarea');
      field.value = text;
      field.readOnly = true;
      field.style.cssText = 'position:fixed;left:0;top:0;opacity:0;font-size:16px;pointer-events:none';
      const focus = document.activeElement;
      let ok = false;
      try {
        document.body.appendChild(field);
        field.select();
        field.setSelectionRange(0, text.length);
        ok = document.execCommand('copy');
      } catch { /* Offer manual copying below. */ }
      finally {
        field.remove();
        if (focus instanceof HTMLElement) focus.focus({preventScroll:true});
      }
      setState(ok ? 'done' : 'manual');
    }
  }

  return <div className="daos-remix">
    <div className="remix-actions">
      <a href={repository} target="_blank" rel="noopener noreferrer" aria-label={en ? 'View DaOS Wedding on GitHub' : '在 GitHub 查看 DaOS Wedding'} title="DaOS Wedding · GitHub">
        {/* GitHub Octicons · MIT */}
        <svg width="21" height="21" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M6.766 11.328c-2.063-.25-3.516-1.734-3.516-3.656 0-.781.281-1.625.75-2.188-.203-.515-.172-1.609.063-2.062.625-.078 1.468.25 1.968.703.594-.187 1.219-.281 1.985-.281.765 0 1.39.094 1.953.265.484-.437 1.344-.765 1.969-.687.218.422.25 1.515.046 2.047.5.593.766 1.39.766 2.203 0 1.922-1.453 3.375-3.547 3.64.531.344.89 1.094.89 1.954v1.625c0 .468.391.734.86.547C13.781 14.359 16 11.53 16 8.03 16 3.61 12.406 0 7.984 0 3.563 0 0 3.61 0 8.031a7.88 7.88 0 0 0 5.172 7.422c.422.156.828-.125.828-.547v-1.25c-.219.094-.5.156-.75.156-1.031 0-1.64-.562-2.078-1.609-.172-.422-.36-.672-.719-.719-.187-.015-.25-.093-.25-.187 0-.188.313-.328.625-.328.453 0 .844.281 1.25.86.313.452.64.655 1.031.655s.641-.14 1-.5c.266-.265.47-.5.657-.656"/></svg>
      </a>
      <button type="button" onClick={copy} aria-describedby="remix-help">
        {en ? 'Make yours' : '制作同款'}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {state === 'done' ? <path d="m4 12 5 5L20 6"/> : <><rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 5V4a2 2 0 0 0-2-2H5a3 3 0 0 0-3 3v8a2 2 0 0 0 2 2h1"/></>}
        </svg>
      </button>
    </div>
    <div role="status" id="remix-help">
      {state === 'manual' ? (en ? 'Select the text below and copy it to your Coding Agent.' : '请长按下方文字，复制给 Coding Agent')
        : state === 'done' ? (en ? 'Copied! Paste into your Coding Agent.' : '已复制，请粘贴给 Coding Agent')
        : (en ? 'Copy a prompt for your Coding Agent' : '复制提示词给 Coding Agent')}
    </div>
    {state === 'manual' && <div className="remix-manual">
      <textarea ref={manual} readOnly rows={6} value={text} onClick={e => e.currentTarget.select()} aria-label={en ? 'Prompt for a Coding Agent' : '给 Coding Agent 的提示词'}/>
      <button type="button" onClick={() => setState('ready')}>{en ? 'Close' : '收起'}</button>
    </div>}
  </div>;
}
