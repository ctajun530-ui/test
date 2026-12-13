// 업무분야 아이콘 (홈페이지·관리자 페이지 공용)
window.ICONS = {
  ledger:   { name: '장부',     d: '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H20v-3"/><path d="M8 7.5h8M8 11h8M8 14.5h5"/>' },
  report:   { name: '신고서',   d: '<path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5"/><path d="m9 14.5 2 2 4-4.5"/>' },
  house:    { name: '부동산',   d: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>' },
  family:   { name: '가족',     d: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20.5a6 6 0 0 1 12 0"/><circle cx="17.2" cy="9.3" r="2.5"/><path d="M15.6 14.6A5 5 0 0 1 21.5 19.6"/>' },
  shield:   { name: '보호',     d: '<path d="M12 3 20 6v6c0 4.6-3.4 8.3-8 9.2C7.4 20.3 4 16.6 4 12V6z"/><path d="m8.6 12.2 2.4 2.4 4.6-5"/>' },
  scale:    { name: '법률',     d: '<path d="M12 4v16M8 20h8M5 7h14"/><path d="M12 4v3"/><path d="M5 7 2.5 13a2.6 2.6 0 0 0 5 0z"/><path d="M19 7l-2.5 6a2.6 2.6 0 0 0 5 0z"/>' },
  calc:     { name: '계산기',   d: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8.5 6.5h7v3h-7z"/><path d="M8.7 13.2h.01M12 13.2h.01M15.3 13.2h.01M8.7 16.8h.01M12 16.8h.01M15.3 16.8h.01" stroke-width="2.4"/>' },
  building: { name: '법인',     d: '<path d="M4.5 21V4.5A1.5 1.5 0 0 1 6 3h8a1.5 1.5 0 0 1 1.5 1.5V21"/><path d="M15.5 9H19a1 1 0 0 1 1 1v11"/><path d="M3 21h18"/><path d="M8 7.5h4M8 11h4M8 14.5h4"/>' },
  coins:    { name: '돈',       d: '<ellipse cx="9" cy="6.5" rx="6" ry="2.8"/><path d="M3 6.5v4c0 1.5 2.7 2.8 6 2.8s6-1.3 6-2.8v-4"/><path d="M3 10.5v4c0 1.5 2.7 2.8 6 2.8.7 0 1.4-.1 2-.2"/><circle cx="17" cy="16.5" r="4"/><path d="M17 14.8v3.4"/>' },
  calendar: { name: '일정',     d: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="m9.2 15 2 2 3.8-3.8"/>' },
  chart:    { name: '분석',     d: '<path d="M4 20.5h16"/><path d="M7 17v-4.5M12 17V8M17 17v-6.5"/><path d="m5 9 5-4 4 3 5-4"/>' },
  people:   { name: '상담',     d: '<path d="M20.5 12a8.5 8.5 0 0 1-12.4 7.5L3.5 21l1.4-4.4A8.5 8.5 0 1 1 20.5 12z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01" stroke-width="2.4"/>' },
};
window.iconSvg = function (key, size) {
  const i = window.ICONS[key];
  if (!i) return null;
  const s = size || 28;
  return `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${i.d}</svg>`;
};
