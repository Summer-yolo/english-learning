import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BookOpen, Bookmark, Check, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, FileUp, Folder, Headphones, Layers, Menu, Plus, RotateCcw, Search, Settings2, Sparkles, Volume2, X } from 'lucide-react';
import './styles.css';

const seed = {
  books: [],
  folders: [
    { id: 'daily', name: '日常表达', words: [
      { id: 'w1', word: 'serendipity', phonetic: '/ˌser.ənˈdɪp.ə.ti/', meaning: '意外发现珍奇事物的本领；机缘巧合', example: 'Finding that little café was pure serendipity.', mastered: false },
      { id: 'w2', word: 'genuine', phonetic: '/ˈdʒen.ju.ɪn/', meaning: '真诚的；真正的', example: 'She showed genuine interest in my story.', mastered: false },
      { id: 'w3', word: 'overwhelmed', phonetic: '/ˌəʊ.vəˈwelmd/', meaning: '不知所措的；难以承受的', example: 'I felt overwhelmed by all the new information.', mastered: true },
    ] },
    { id: 'reading', name: '阅读积累', words: [
      { id: 'w4', word: 'subtle', phonetic: '/ˈsʌt.əl/', meaning: '微妙的；不易察觉的', example: 'There is a subtle difference between the two.', mastered: false },
    ] },
  ],
};

function loadData() {
  try { const saved = JSON.parse(localStorage.getItem('wordspace-data')); return saved && Array.isArray(saved.books) && Array.isArray(saved.folders) ? saved : seed; }
  catch { return seed; }
}
function parseFile(text, fileName) {
  if (fileName.toLowerCase().endsWith('.json')) {
    const parsed = JSON.parse(text);
    const list = Array.isArray(parsed) ? parsed : (parsed.words || parsed.vocabulary || []);
    return list.map(normalizeWord).filter(w => w.word && w.meaning);
  }
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (!lines.length) return [];
  const first = lines[0].toLowerCase();
  const hasHeader = /word|单词|英文/.test(first) && /meaning|translation|释义|中文/.test(first);
  const rows = hasHeader ? lines.slice(1) : lines;
  const delimiter = lines[0].includes('\t') ? '\t' : (lines[0].includes(',') ? ',' : null);
  return rows.map(line => {
    const cells = delimiter ? line.split(delimiter).map(s => s.trim().replace(/^"|"$/g, '')) : line.split(/\s*[-—]\s*/);
    return normalizeWord({ word: cells[0], meaning: cells[1], phonetic: cells[2], example: cells[3] });
  }).filter(w => w.word && w.meaning);
}
function normalizeWord(value = {}) {
  return { id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`, word: String(value.word || value.english || value.term || '').trim(), meaning: String(value.meaning || value.translation || value.chinese || '').trim(), phonetic: String(value.phonetic || value.pronunciation || '').trim(), example: String(value.example || '').trim(), mastered: Boolean(value.mastered) };
}

function App() {
  const [data, setData] = useState(loadData);
  const [section, setSection] = useState('imported');
  const [activeBook, setActiveBook] = useState(null);
  const [activeFolder, setActiveFolder] = useState(null);
  const [query, setQuery] = useState('');
  const [review, setReview] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [showAdd, setShowAdd] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [showFolderInput, setShowFolderInput] = useState(false);
  const [notice, setNotice] = useState('');
  const fileRef = useRef(null);

  useEffect(() => { localStorage.setItem('wordspace-data', JSON.stringify(data)); }, [data]);
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(''), 3000); return () => clearTimeout(timer); }, [notice]);

  const selectedFolder = data.folders.find(f => f.id === activeFolder) || data.folders[0];
  const selectedBook = data.books.find(b => b.id === activeBook) || data.books[0];
  const currentWords = section === 'imported' ? (selectedBook?.words || []) : (selectedFolder?.words || []);
  const filteredWords = useMemo(() => currentWords.filter(w => `${w.word} ${w.meaning}`.toLowerCase().includes(query.toLowerCase())), [currentWords, query]);
  const reviewWords = currentWords;
  const currentCard = reviewWords[cardIndex % Math.max(1, reviewWords.length)];
  const totalWords = data.folders.reduce((sum, f) => sum + f.words.length, 0);
  const learned = data.folders.reduce((sum, f) => sum + f.words.filter(w => w.mastered).length, 0);

  function switchSection(next) { setSection(next); setQuery(''); setReview(false); setCardIndex(0); }
  function updateWords(updater) {
    setData(prev => section === 'imported'
      ? { ...prev, books: prev.books.map(b => b.id === (selectedBook?.id || activeBook) ? { ...b, words: updater(b.words) } : b) }
      : { ...prev, folders: prev.folders.map(f => f.id === (selectedFolder?.id || activeFolder) ? { ...f, words: updater(f.words) } : f) });
  }
  async function importFile(event) {
    const file = event.target.files?.[0]; if (!file) return;
    try {
      const words = parseFile(await file.text(), file.name);
      if (!words.length) { setNotice('没有识别到单词，请检查文件内容和格式。'); return; }
      const book = { id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), name: file.name.replace(/\.[^.]+$/, ''), words };
      setData(prev => ({ ...prev, books: [...prev.books, book] })); setActiveBook(book.id); switchSection('imported'); setNotice(`已导入 ${words.length} 个单词`);
    } catch { setNotice('文件读取失败，请使用 CSV、TXT 或 JSON 格式。'); }
    event.target.value = '';
  }
  function addWord(event) {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    const word = normalizeWord({ word: form.get('word'), meaning: form.get('meaning'), phonetic: form.get('phonetic'), example: form.get('example') });
    if (!word.word || !word.meaning) return;
    setData(prev => ({ ...prev, folders: prev.folders.map(f => f.id === (selectedFolder?.id || activeFolder) ? { ...f, words: [word, ...f.words] } : f) }));
    setShowAdd(false); setNotice(`“${word.word}”已加入「${selectedFolder?.name || '文件夹'}」`);
  }
  function addFolder(event) {
    event.preventDefault(); const name = newFolderName.trim(); if (!name) return;
    const folder = { id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), name, words: [] };
    setData(prev => ({ ...prev, folders: [...prev.folders, folder] })); setActiveFolder(folder.id); setNewFolderName(''); setShowFolderInput(false); setNotice('文件夹已创建');
  }
  function markMastered(mastered) {
    const wordId = currentCard?.id;
    if (wordId) updateWords(words => words.map(w => w.id === wordId ? { ...w, mastered } : w));
    setRevealed(false); setCardIndex(i => (i + 1) % Math.max(1, reviewWords.length));
  }
  function speak(text) { if ('speechSynthesis' in window) { window.speechSynthesis.cancel(); const utterance = new SpeechSynthesisUtterance(text); utterance.lang = 'en-US'; window.speechSynthesis.speak(utterance); } }

  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#home" onClick={e => e.preventDefault()}><span className="brand-mark"><BookOpen size={19}/></span><span>词间<span className="brand-dot">.</span><small>WORDSPACE</small></span></a>
      <div className="side-label">学习空间</div>
      <button className={`nav-item ${section === 'imported' ? 'active' : ''}`} onClick={() => switchSection('imported')}><BookOpen size={18}/><span>导入单词书</span><span className="nav-count">{data.books.length}</span></button>
      <button className={`nav-item ${section === 'personal' ? 'active' : ''}`} onClick={() => switchSection('personal')}><Bookmark size={18}/><span>我的单词</span><span className="nav-count">{totalWords}</span></button>
      <div className="side-label folder-label">自定义文件夹 <button title="新建文件夹" onClick={() => setShowFolderInput(!showFolderInput)}><Plus size={16}/></button></div>
      {showFolderInput && <form className="folder-create" onSubmit={addFolder}><input autoFocus value={newFolderName} onChange={e => setNewFolderName(e.target.value)} placeholder="文件夹名称"/><button type="submit" aria-label="创建"><Check size={15}/></button></form>}
      <div className="folder-list">{data.folders.map(folder => <button key={folder.id} className={`folder-item ${section === 'personal' && selectedFolder?.id === folder.id ? 'chosen' : ''}`} onClick={() => { setActiveFolder(folder.id); switchSection('personal'); }}><Folder size={16}/><span>{folder.name}</span><small>{folder.words.length}</small></button>)}</div>
      <div className="sidebar-bottom"><div className="mini-progress"><span className="progress-icon"><Sparkles size={16}/></span><div><b>每天进步一点</b><small>已掌握 {learned} / {totalWords} 个单词</small></div></div><div className="progress-track"><i style={{ width: `${totalWords ? learned / totalWords * 100 : 0}%` }}/></div><button className="settings-link"><Settings2 size={16}/>学习设置 <ChevronRight size={15}/></button></div>
    </aside>

    <main className="main-area">
      <header className="topbar"><div className="breadcrumb"><span>学习空间</span><ChevronRight size={14}/><b>{section === 'imported' ? '导入单词书' : '我的单词'}</b></div><div className="top-actions"><span className="streak"><Sparkles size={15}/> 今日学习</span><span className="avatar">S</span></div></header>
      <div className="content">
        <section className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line"/> YOUR VOCABULARY SPACE</div><h1>{section === 'imported' ? '单词书，随学随记。' : '把遇见的词，收进自己的词库。'}</h1><p>{section === 'imported' ? '导入你喜欢的单词书，开启专注学习。' : '亲手收藏的单词，值得用自己的方式整理。'}</p></div><div className="welcome-art"><span className="art-orbit orbit-one"/><span className="art-orbit orbit-two"/><span className="art-book"><BookOpen size={29}/></span><span className="art-spark">✦</span></div></section>

        <div className="entry-tabs"><button onClick={() => switchSection('imported')} className={section === 'imported' ? 'selected' : ''}><span className="tab-icon purple"><BookOpen size={17}/></span><span><b>导入单词书</b><small>学习外部词书</small></span></button><button onClick={() => switchSection('personal')} className={section === 'personal' ? 'selected' : ''}><span className="tab-icon green"><Bookmark size={17}/></span><span><b>我的单词</b><small>管理个人词库</small></span></button></div>

        <section className="section-heading"><div><div className="heading-title"><h2>{section === 'imported' ? '我的单词书' : '我的文件夹'}</h2><span className="subtle-count">{section === 'imported' ? `${data.books.length} 本` : `${data.folders.length} 个`}</span></div><p>{section === 'imported' ? '从文件导入词书，单独开启背诵。' : `当前分类：${selectedFolder?.name || '未创建文件夹'}`}</p></div><div className="heading-actions">{section === 'imported' ? <><input ref={fileRef} type="file" accept=".csv,.txt,.json,text/csv,text/plain,application/json" hidden onChange={importFile}/><button className="button primary" onClick={() => fileRef.current?.click()}><FileUp size={17}/>导入单词书</button></> : <button className="button primary" onClick={() => setShowAdd(true)}><Plus size={17}/>添加单词</button>}</div></section>

        {section === 'imported' && data.books.length === 0 && <div className="import-hint"><div className="hint-icon"><FileUp size={21}/></div><div><b>从你的单词书开始</b><p>支持 CSV、TXT、JSON 文件，导入的词书会作为独立入口保存。</p></div><button className="text-button" onClick={() => setNotice('CSV/TXT 每行一个单词：英文,中文,音标,例句；JSON 支持 words 数组。')}>查看格式 <CircleHelp size={15}/></button></div>}

        {section === 'imported' && data.books.length > 0 && <div className="book-grid">{data.books.map((book, index) => <article key={book.id} className={`book-card ${selectedBook?.id === book.id ? 'book-selected' : ''}`} onClick={() => { setActiveBook(book.id); setReview(false); setCardIndex(0); }}><div className={`book-cover cover-${index % 3}`}><span className="cover-top">WORDSPACE · VOCAB</span><BookOpen size={29}/><span className="cover-bottom">{String(index + 1).padStart(2, '0')}</span></div><div className="book-info"><div className="book-title-row"><b>{book.name}</b>{selectedBook?.id === book.id && <span className="current-tag">当前</span>}</div><span>{book.words.length} 个单词</span><div className="book-card-bottom"><span><Layers size={13}/> 外部词书</span><button aria-label="打开词书" onClick={e => { e.stopPropagation(); setActiveBook(book.id); setReview(false); }}><ChevronRight size={16}/></button></div></div></article>)}<button className="add-book-card" onClick={() => fileRef.current?.click()}><span><Plus size={19}/></span><b>导入另一本</b><small>CSV · TXT · JSON</small></button></div>}

        {section === 'personal' && <div className="folder-summary"><div className="folder-summary-icon"><Folder size={22}/></div><div><b>{selectedFolder?.name || '创建你的第一个文件夹'}</b><small>{selectedFolder ? `${selectedFolder.words.length} 个单词 · 仅在「我的单词」中背诵` : '通过左侧的 + 新建自定义文件夹'}</small></div><button className="button secondary" onClick={() => setShowAdd(true)}><Plus size={16}/>添加单词</button></div>}

        {currentWords.length > 0 && <div className="word-tools"><div className="list-title"><h3>{section === 'imported' ? selectedBook?.name || '单词列表' : '单词列表'}</h3><span>{currentWords.length} 个词</span></div><div className="list-actions"><label className="search-box"><Search size={16}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="搜索单词..."/><kbd>⌘ K</kbd></label><button className="button study-button" onClick={() => { setReview(true); setRevealed(false); setCardIndex(0); }}><Sparkles size={16}/>开始背诵</button></div></div>}

        {currentWords.length > 0 ? <div className="word-list">{filteredWords.map((word, i) => <article className="word-row" key={word.id}><span className="word-number">{String(i + 1).padStart(2, '0')}</span><div className="word-main"><b>{word.word}</b>{word.phonetic && <span className="phonetic">{word.phonetic}</span>}</div><div className="word-meaning">{word.meaning}</div><button className="audio-button" title="朗读单词" onClick={() => speak(word.word)}><Volume2 size={17}/></button><span className={`mastery ${word.mastered ? 'done' : ''}`}>{word.mastered ? <><Check size={13}/>已掌握</> : '待复习'}</span><button className="row-more" title="移除单词" onClick={() => { if (confirm(`从列表中移除 ${word.word}？`)) updateWords(words => words.filter(w => w.id !== word.id)); }}><X size={15}/></button></article>)}{filteredWords.length === 0 && <div className="no-results">没有找到匹配的单词。</div>}</div> : <div className="empty-state"><span className="empty-icon">{section === 'imported' ? <BookOpen size={25}/> : <Bookmark size={25}/>}</span><b>{section === 'imported' ? '还没有导入单词书' : '这个文件夹还是空的'}</b><p>{section === 'imported' ? '导入你已有的单词书，开始专属背诵。' : '添加想记住的单词，或先创建一个新的文件夹。'}</p><button className="button primary" onClick={() => section === 'imported' ? fileRef.current?.click() : setShowAdd(true)}>{section === 'imported' ? <><FileUp size={16}/>选择单词书</> : <><Plus size={16}/>添加第一个单词</>}</button></div>}
        <footer className="footer-note"><span>✦</span> 每一个新单词，都是通往更大世界的一扇窗。</footer>
      </div>
    </main>

    {showAdd && <div className="modal-backdrop" onClick={() => setShowAdd(false)}><div className="modal" onClick={e => e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">PERSONAL VOCABULARY</span><h2>添加一个新单词</h2><p>添加后会保存到「{selectedFolder?.name || '当前文件夹'}」。</p></div><button className="icon-close" onClick={() => setShowAdd(false)}><X size={19}/></button></div><form className="word-form" onSubmit={addWord}><label>英文单词 <em>*</em><input name="word" required autoFocus placeholder="例如：serendipity"/></label><label>中文释义 <em>*</em><input name="meaning" required placeholder="输入单词的意思"/></label><label>音标 <span>选填</span><input name="phonetic" placeholder="例如：/ˌser.ənˈdɪp.ə.ti/"/></label><label>例句 <span>选填</span><textarea name="example" rows="3" placeholder="用这个单词造一个句子..."/></label><div className="form-actions"><button type="button" className="button secondary" onClick={() => setShowAdd(false)}>取消</button><button className="button primary" type="submit"><Plus size={16}/>保存单词</button></div></form></div></div>}

    {review && <div className="review-overlay"><header className="review-top"><button className="icon-close" onClick={() => setReview(false)}><X size={20}/></button><div className="review-context"><span>正在背诵</span><b>{section === 'imported' ? selectedBook?.name : selectedFolder?.name}</b></div><span className="review-count">{reviewWords.length ? `${cardIndex + 1} / ${reviewWords.length}` : '0 / 0'}</span></header>{reviewWords.length ? <div className="review-stage"><span className="eyebrow">WORD CARD</span><div className="review-card"><div className="card-topline"><span>{section === 'imported' ? '单词书' : '我的单词'}</span><button onClick={() => speak(currentCard.word)}><Volume2 size={17}/> 听发音</button></div><div className="card-word">{currentCard.word}</div>{currentCard.phonetic && <div className="card-phonetic">{currentCard.phonetic}</div>}{revealed ? <div className="card-answer"><div className="answer-divider"/><b>{currentCard.meaning}</b>{currentCard.example && <p>{currentCard.example}</p>}</div> : <button className="reveal-button" onClick={() => setRevealed(true)}>显示释义 <ChevronDown size={16}/></button>}<div className="card-footer"><span><RotateCcw size={14}/> 认真回想，再揭晓答案</span><span>{String(cardIndex + 1).padStart(2, '0')} <i>/</i> {String(reviewWords.length).padStart(2, '0')}</span></div></div>{revealed ? <div className="review-controls"><button className="button secondary" onClick={() => markMastered(false)}>还不熟悉 <RotateCcw size={16}/></button><button className="button primary" onClick={() => markMastered(true)}><Check size={17}/>记住了</button></div> : <button className="skip-button" onClick={() => { setRevealed(false); setCardIndex(i => (i + 1) % reviewWords.length); }}>暂时跳过 <ChevronRight size={15}/></button>}<div className="review-progress"><i style={{ width: `${((cardIndex + 1) / reviewWords.length) * 100}%` }}/></div></div> : <div className="review-empty"><span><BookOpen size={25}/></span><h2>这里还没有单词</h2><p>先添加一些单词，再开始背诵吧。</p><button className="button primary" onClick={() => { setReview(false); section === 'personal' ? setShowAdd(true) : fileRef.current?.click(); }}>添加单词</button></div>}</div>}
    {notice && <div className="toast"><Check size={16}/>{notice}</div>}
  </div>;
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);
