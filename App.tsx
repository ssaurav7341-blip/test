
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ViewMode, GitHubFile, RepoDetails, AppState } from './types';
import { GitHubService } from './services/githubService';
import { GeminiService } from './services/geminiService';
import { FolderIcon, FileIcon, GithubIcon, SaveIcon, ChevronRightIcon, SparklesIcon } from './components/Icons';

const App: React.FC = () => {
  const [view, setView] = useState<ViewMode>(ViewMode.Setup);
  const [state, setState] = useState<AppState>({
    token: localStorage.getItem('gh_token') || '',
    repoDetails: null,
    currentPath: '',
    files: [],
    selectedFile: null,
    fileContent: '',
    isDirty: false,
    isLoading: false,
    error: null,
  });

  const [repoInput, setRepoInput] = useState('');
  const [branchInput, setBranchInput] = useState('main');
  const [originalContent, setOriginalContent] = useState('');
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [suggestedCommit, setSuggestedCommit] = useState('');
  const [showCommitModal, setShowCommitModal] = useState(false);

  const ghService = useMemo(() => state.token ? new GitHubService(state.token) : null, [state.token]);
  const geminiService = useMemo(() => new GeminiService(), []);

  // Fetch directory content
  const loadDirectory = useCallback(async (path: string) => {
    if (!ghService || !state.repoDetails) return;
    setState(prev => ({ ...prev, isLoading: true, error: null }));
    try {
      const files = await ghService.getRepoContent(
        state.repoDetails.owner,
        state.repoDetails.repo,
        path,
        state.repoDetails.branch
      );
      setState(prev => ({ ...prev, files, currentPath: path, isLoading: false }));
    } catch (err: any) {
      setState(prev => ({ ...prev, error: err.message, isLoading: false }));
    }
  }, [ghService, state.repoDetails]);

  // Connect to repo
  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!state.token || !repoInput) {
      setState(prev => ({ ...prev, error: 'Token and Repo URL are required' }));
      return;
    }

    const match = repoInput.match(/github\.com\/([^/]+)\/([^/]+)/);
    if (!match) {
      setState(prev => ({ ...prev, error: 'Invalid GitHub URL' }));
      return;
    }

    const details: RepoDetails = {
      owner: match[1],
      repo: match[2].replace('.git', ''),
      branch: branchInput || 'main'
    };

    localStorage.setItem('gh_token', state.token);
    setState(prev => ({ ...prev, repoDetails: details, error: null, isLoading: true }));
    
    // Validate connection by fetching root
    try {
      const service = new GitHubService(state.token);
      await service.getRepoContent(details.owner, details.repo, '', details.branch);
      setView(ViewMode.Explorer);
      setState(prev => ({ ...prev, isLoading: false, repoDetails: details }));
    } catch (err: any) {
      setState(prev => ({ ...prev, error: 'Could not connect: ' + err.message, isLoading: false }));
    }
  };

  // Select a file or folder
  const handleItemClick = async (item: GitHubFile) => {
    if (item.type === 'dir') {
      loadDirectory(item.path);
    } else {
      if (!ghService || !state.repoDetails) return;
      setState(prev => ({ ...prev, isLoading: true, error: null }));
      try {
        const { content, sha } = await ghService.getFileContent(
          state.repoDetails.owner,
          state.repoDetails.repo,
          item.path,
          state.repoDetails.branch
        );
        setState(prev => ({ 
          ...prev, 
          selectedFile: { ...item, sha }, // Store current SHA
          fileContent: content,
          isDirty: false,
          isLoading: false 
        }));
        setOriginalContent(content);
        setAiExplanation(null);
        setSuggestedCommit('');
      } catch (err: any) {
        setState(prev => ({ ...prev, error: err.message, isLoading: false }));
      }
    }
  };

  // Ask AI for explanation
  const handleExplain = async () => {
    if (!state.selectedFile || !state.fileContent) return;
    setAiExplanation('Thinking...');
    const explanation = await geminiService.explainCode(state.fileContent, state.selectedFile.name);
    setAiExplanation(explanation);
  };

  // Save changes
  const handleSave = async () => {
    if (!state.selectedFile || !state.isDirty || !ghService || !state.repoDetails) return;
    
    setState(prev => ({ ...prev, isLoading: true }));
    try {
      // Step 1: Get AI suggested commit message if not provided
      let msg = suggestedCommit;
      if (!msg) {
        msg = await geminiService.generateCommitMessage(originalContent, state.fileContent, state.selectedFile.name);
      }

      await ghService.updateFile(
        state.repoDetails.owner,
        state.repoDetails.repo,
        state.selectedFile.path,
        state.fileContent,
        state.selectedFile.sha,
        msg,
        state.repoDetails.branch
      );

      // Refresh file data
      const { sha } = await ghService.getFileContent(
        state.repoDetails.owner,
        state.repoDetails.repo,
        state.selectedFile.path,
        state.repoDetails.branch
      );

      setState(prev => ({ 
        ...prev, 
        selectedFile: { ...prev.selectedFile!, sha }, 
        isDirty: false, 
        isLoading: false 
      }));
      setOriginalContent(state.fileContent);
      setSuggestedCommit('');
      setShowCommitModal(false);
      alert('File updated successfully!');
    } catch (err: any) {
      setState(prev => ({ ...prev, error: err.message, isLoading: false }));
    }
  };

  // Effect to load initial directory when switching to explorer
  useEffect(() => {
    if (view === ViewMode.Explorer && state.repoDetails) {
      loadDirectory('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-900 text-slate-200">
      {/* Header */}
      <header className="h-16 border-b border-slate-800 flex items-center justify-between px-6 bg-slate-900/50 backdrop-blur-md sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <GithubIcon className="w-8 h-8 text-indigo-400" />
          <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-cyan-400">
            GitMind AI
          </h1>
        </div>
        {state.repoDetails && (
          <div className="hidden md:flex items-center gap-2 text-sm text-slate-400">
            <span className="font-medium text-slate-300">{state.repoDetails.owner}</span>
            <ChevronRightIcon className="w-4 h-4" />
            <span className="font-medium text-slate-300">{state.repoDetails.repo}</span>
            <span className="ml-4 px-2 py-0.5 bg-slate-800 rounded border border-slate-700 text-xs">
              branch: {state.repoDetails.branch}
            </span>
          </div>
        )}
        <div className="flex items-center gap-4">
          {view === ViewMode.Explorer && (
            <button 
              onClick={() => setView(ViewMode.Setup)}
              className="text-sm text-slate-400 hover:text-white transition-colors"
            >
              Switch Repo
            </button>
          )}
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500" />
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        {view === ViewMode.Setup ? (
          <div className="flex-1 flex items-center justify-center p-6">
            <div className="max-w-md w-full bg-slate-800 p-8 rounded-2xl border border-slate-700 shadow-2xl">
              <h2 className="text-2xl font-bold mb-6 text-center">Connect Repository</h2>
              <form onSubmit={handleConnect} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1 text-slate-400">GitHub Personal Access Token</label>
                  <input 
                    type="password"
                    value={state.token || ''}
                    onChange={e => setState(prev => ({ ...prev, token: e.target.value }))}
                    placeholder="ghp_xxxxxxxxxxxx"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    required
                  />
                  <p className="mt-1 text-xs text-slate-500 italic">Needs 'repo' scope permissions.</p>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1 text-slate-400">GitHub Repo URL</label>
                  <input 
                    type="text"
                    value={repoInput}
                    onChange={e => setRepoInput(e.target.value)}
                    placeholder="https://github.com/user/repo"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1 text-slate-400">Branch (Optional)</label>
                  <input 
                    type="text"
                    value={branchInput}
                    onChange={e => setBranchInput(e.target.value)}
                    placeholder="main"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  />
                </div>
                {state.error && <div className="text-red-400 text-sm py-2">{state.error}</div>}
                <button 
                  type="submit"
                  disabled={state.isLoading}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-indigo-500/20"
                >
                  {state.isLoading ? 'Connecting...' : 'Connect to Repository'}
                </button>
              </form>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex overflow-hidden">
            {/* Sidebar / Explorer */}
            <aside className="w-72 border-r border-slate-800 flex flex-col bg-slate-900/30">
              <div className="p-4 border-b border-slate-800">
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Explorer</h3>
                <div className="text-sm font-medium text-slate-300 truncate">
                  {state.currentPath || '/root'}
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-2">
                {state.currentPath && (
                  <button 
                    onClick={() => {
                      const parts = state.currentPath.split('/');
                      parts.pop();
                      loadDirectory(parts.join('/'));
                    }}
                    className="w-full text-left p-2 hover:bg-slate-800 rounded-lg text-sm text-indigo-400 flex items-center gap-2"
                  >
                    <FolderIcon className="w-4 h-4" /> .. (up)
                  </button>
                )}
                {state.isLoading && state.files.length === 0 ? (
                  <div className="p-4 text-center text-slate-500 italic">Loading...</div>
                ) : (
                  state.files.map(file => (
                    <button
                      key={file.sha}
                      onClick={() => handleItemClick(file)}
                      className={`w-full text-left p-2 rounded-lg text-sm flex items-center gap-3 transition-colors ${
                        state.selectedFile?.path === file.path ? 'bg-indigo-600/20 text-indigo-300' : 'hover:bg-slate-800 text-slate-400'
                      }`}
                    >
                      {file.type === 'dir' ? <FolderIcon className="w-4 h-4 text-amber-400" /> : <FileIcon className="w-4 h-4 text-slate-500" />}
                      <span className="truncate">{file.name}</span>
                    </button>
                  ))
                )}
              </div>
            </aside>

            {/* Main Content / Editor */}
            <section className="flex-1 flex flex-col min-w-0 bg-slate-950">
              {state.selectedFile ? (
                <>
                  <div className="h-12 border-b border-slate-800 flex items-center justify-between px-4 bg-slate-900/50">
                    <div className="flex items-center gap-2 overflow-hidden">
                      <FileIcon className="w-4 h-4 text-slate-500 flex-shrink-0" />
                      <span className="text-sm font-medium truncate">{state.selectedFile.name}</span>
                      {state.isDirty && <span className="w-2 h-2 rounded-full bg-indigo-500" title="Unsaved changes" />}
                    </div>
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={handleExplain}
                        className="flex items-center gap-2 px-3 py-1 bg-slate-800 hover:bg-slate-700 rounded text-xs font-medium border border-slate-700"
                      >
                        <SparklesIcon className="w-3 h-3 text-cyan-400" />
                        AI Explain
                      </button>
                      <button 
                        disabled={!state.isDirty || state.isLoading}
                        onClick={() => setShowCommitModal(true)}
                        className={`flex items-center gap-2 px-4 py-1.5 rounded text-xs font-bold transition-all ${
                          state.isDirty ? 'bg-indigo-600 hover:bg-indigo-500 text-white' : 'bg-slate-800 text-slate-600 cursor-not-allowed'
                        }`}
                      >
                        <SaveIcon className="w-3 h-3" />
                        Save Changes
                      </button>
                    </div>
                  </div>
                  <div className="flex-1 relative overflow-hidden">
                    <textarea 
                      className="absolute inset-0 w-full h-full bg-transparent text-slate-300 p-6 code-font text-sm resize-none focus:outline-none leading-relaxed"
                      value={state.fileContent}
                      onChange={e => setState(prev => ({ ...prev, fileContent: e.target.value, isDirty: true }))}
                      spellCheck={false}
                    />
                  </div>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
                  <div className="w-20 h-20 bg-slate-900 rounded-3xl flex items-center justify-center border border-slate-800 mb-6 shadow-inner">
                    <GithubIcon className="w-10 h-10 text-slate-700" />
                  </div>
                  <h2 className="text-xl font-bold text-slate-300 mb-2">No file selected</h2>
                  <p className="text-slate-500 max-w-xs">
                    Choose a file from the explorer on the left to start viewing and editing.
                  </p>
                </div>
              )}
            </section>

            {/* AI Insight Panel (Only if visible) */}
            {(aiExplanation || showCommitModal) && (
              <aside className="w-80 border-l border-slate-800 flex flex-col bg-slate-900/50 backdrop-blur-sm overflow-y-auto">
                {showCommitModal ? (
                  <div className="p-6 space-y-4">
                    <h3 className="text-lg font-bold flex items-center gap-2">
                      <SaveIcon className="w-5 h-5 text-indigo-400" />
                      Review Changes
                    </h3>
                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-slate-500 uppercase">Commit Message</label>
                      <textarea 
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-sm focus:ring-1 focus:ring-indigo-500 outline-none"
                        placeholder="Loading AI suggestion..."
                        rows={4}
                        value={suggestedCommit}
                        onChange={e => setSuggestedCommit(e.target.value)}
                      />
                      <button 
                        onClick={async () => {
                          setSuggestedCommit('Analyzing changes...');
                          const msg = await geminiService.generateCommitMessage(originalContent, state.fileContent, state.selectedFile?.name || '');
                          setSuggestedCommit(msg);
                        }}
                        className="text-[10px] text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                      >
                        <SparklesIcon className="w-3 h-3" /> Regenerate with AI
                      </button>
                    </div>
                    <div className="pt-4 flex gap-2">
                      <button 
                        onClick={() => setShowCommitModal(false)}
                        className="flex-1 px-4 py-2 rounded-lg bg-slate-800 text-sm hover:bg-slate-700"
                      >
                        Cancel
                      </button>
                      <button 
                        onClick={handleSave}
                        className="flex-1 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-500 shadow-lg shadow-indigo-600/20"
                      >
                        Push Commit
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-6">
                    <h3 className="text-lg font-bold flex items-center gap-2 mb-4">
                      <SparklesIcon className="w-5 h-5 text-cyan-400" />
                      AI Insight
                    </h3>
                    <div className="text-sm text-slate-400 leading-relaxed whitespace-pre-wrap">
                      {aiExplanation === 'Thinking...' ? (
                        <div className="flex flex-col gap-3 animate-pulse">
                          <div className="h-4 bg-slate-800 rounded w-full" />
                          <div className="h-4 bg-slate-800 rounded w-5/6" />
                          <div className="h-4 bg-slate-800 rounded w-4/6" />
                        </div>
                      ) : aiExplanation}
                    </div>
                    <button 
                      onClick={() => setAiExplanation(null)}
                      className="mt-6 text-xs text-slate-500 hover:text-slate-300"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </aside>
            )}
          </div>
        )}
      </main>

      {/* Global Loading State */}
      {state.isLoading && !state.files.length && view === ViewMode.Explorer && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="bg-slate-800 p-8 rounded-2xl border border-slate-700 flex flex-col items-center shadow-2xl">
            <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-indigo-400 font-medium animate-pulse">Synchronizing with GitHub...</p>
          </div>
        </div>
      )}

      {/* Footer Info */}
      <footer className="h-10 border-t border-slate-800 bg-slate-900 px-4 flex items-center justify-between text-[10px] text-slate-500">
        <div className="flex items-center gap-4">
          <span>{state.repoDetails ? `Connected: ${state.repoDetails.owner}/${state.repoDetails.repo}` : 'Not Connected'}</span>
          {state.repoDetails && <span>Status: Healthy</span>}
        </div>
        <div>
          Powered by Gemini 3 Flash & GitHub API
        </div>
      </footer>
    </div>
  );
};

export default App;
