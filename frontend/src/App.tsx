import React, { useState, useEffect, useRef } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useNavigate, useParams } from 'react-router-dom';
import { Play, Activity, CheckCircle, XCircle, Code, ArrowLeft, Search, GitPullRequest, ExternalLink, Edit3, Save } from 'lucide-react';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import './index.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

interface Run {
  _id: string;
  issueUrl: string;
  status: string;
  createdAt: string;
  logs: string[];
  diff?: string;
  prTitle?: string;
  prBody?: string;
}

interface Issue {
  number: number;
  title: string;
  state: string;
  labels: { name: string, color: string }[];
  author: string;
  createdAt: string;
  url: string;
}

// ============================================================================
// Dashboard Component
// ============================================================================
function Dashboard() {
  const [runs, setRuns] = useState<Run[]>([]);
  const [inputUrl, setInputUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [filterState, setFilterState] = useState('open');
  const [filterLabel, setFilterLabel] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    fetchRuns();
  }, []);

  const fetchRuns = async () => {
    try {
      const res = await fetch(`${API_URL}/runs`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setRuns(data);
      } else {
        console.error('API returned non-array for runs:', data);
      }
    } catch (err) {
      console.error('Failed to fetch runs:', err);
    }
  };

  const handleBrowseRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputUrl) return;

    // Check if it's an issue url directly
    if (inputUrl.includes('/issues/') && /\d+$/.test(inputUrl)) {
      startRun(inputUrl);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/issues?url=${encodeURIComponent(inputUrl)}&state=${filterState}`);
      const data = await res.json();
      if (res.ok) {
        setIssues(data);
      } else {
        alert(data.error);
      }
    } catch (err) {
      console.error('Failed to fetch issues:', err);
    }
    setLoading(false);
  };

  const startRun = async (issueUrl: string) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/runs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ issueUrl }),
      });
      const data = await res.json();
      navigate(`/run/${data._id}`);
    } catch (err) {
      console.error('Failed to start run:', err);
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    if (status === 'Pending') return <span className="status-badge pending">{status}</span>;
    if (status === 'Complete') return <span className="status-badge complete">{status}</span>;
    if (status === 'Failed') return <span className="status-badge failed">{status}</span>;
    return <span className="status-badge active">{status}</span>;
  };

  // Extract unique labels for dropdown
  const allLabels = Array.from(new Set(issues.flatMap(i => i.labels.map(l => l.name))));
  
  const filteredIssues = issues.filter(issue => {
    if (filterLabel && !issue.labels.some(l => l.name === filterLabel)) return false;
    return true;
  });

  return (
    <div className="animate-fade-in">
      <div className="glass-panel" style={{ marginBottom: '2rem' }}>
        <h2>Start New Agent Run</h2>
        <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>
          Enter a GitHub repository URL to browse issues, or enter an issue URL directly.
        </p>
        <form onSubmit={handleBrowseRepo} className="form-group row-on-desktop">
          <input 
            type="url" 
            value={inputUrl}
            onChange={(e) => setInputUrl(e.target.value)}
            placeholder="e.g., https://github.com/gin-gonic/gin" 
            style={{ flex: 1 }}
            required
          />
          <button type="submit" disabled={loading || !inputUrl}>
            {loading ? 'Loading...' : inputUrl.includes('/issues/') ? <><Play size={18} /> Run Agent</> : <><Search size={18} /> Browse Issues</>}
          </button>
        </form>
      </div>

      {issues.length > 0 && (
        <div className="glass-panel animate-fade-in" style={{ marginBottom: '2rem' }}>
          <div className="filter-group">
            <h3 style={{ margin: 0 }}>Repository Issues</h3>
            <div className="filter-controls">
              <select 
                className="select-filter" 
                value={filterState} 
                onChange={(e) => { setFilterState(e.target.value); }}
              >
                <option value="open">Open Issues</option>
                <option value="closed">Closed Issues</option>
                <option value="all">All Issues</option>
              </select>
              <select 
                className="select-filter"
                value={filterLabel}
                onChange={(e) => setFilterLabel(e.target.value)}
              >
                <option value="">All Labels</option>
                {allLabels.map(l => <option key={l} value={l}>{l}</option>)}
              </select>
              <button className="secondary" onClick={handleBrowseRepo}>Apply State Filter</button>
            </div>
          </div>
          
          <div className="issue-list">
            {filteredIssues.length === 0 && <p style={{ color: 'var(--text-muted)' }}>No issues found matching filters.</p>}
            {filteredIssues.map(issue => (
              <div key={issue.number} className="issue-item">
                <div className="issue-details">
                  <div style={{ fontWeight: 500, fontSize: '1rem', color: 'var(--text)' }}>
                    <a href={issue.url} target="_blank" rel="noreferrer" style={{ color: 'inherit', textDecoration: 'none' }}>
                      {issue.title} <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>#{issue.number}</span>
                    </a>
                  </div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.25rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <span>Opened by {issue.author}</span>
                    {issue.labels.map(l => (
                      <span key={l.name} className="issue-label" style={{ backgroundColor: `#${l.color}33`, color: `#${l.color}`, border: `1px solid #${l.color}66` }}>
                        {l.name}
                      </span>
                    ))}
                  </div>
                </div>
                <button onClick={() => startRun(issue.url)} disabled={loading}>
                  <Play size={14} /> Fix Issue
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <h3>Recent Runs</h3>
      <div style={{ marginTop: '1rem' }}>
        {runs.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>No runs yet. Start one above!</p>
        ) : (
          runs.map(run => (
            <div key={run._id} className="run-card" onClick={() => navigate(`/run/${run._id}`)}>
              <div className="run-header">
                <strong>{run.issueUrl.split('/').slice(-3).join('/')}</strong>
                {getStatusBadge(run.status)}
              </div>
              <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
                Started: {new Date(run.createdAt).toLocaleString()}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ============================================================================
// Run Details Component
// ============================================================================
const PHASES = [
  'Issue Analysis',
  'Repository Setup',
  'Implementation',
  'Validation',
  'PR Generation',
  'Complete'
];

function RunDetails() {
  const { id } = useParams<{ id: string }>();
  const [run, setRun] = useState<Run | null>(null);
  const [prUrl, setPrUrl] = useState('');
  const [raisingPr, setRaisingPr] = useState(false);
  const [isEditingPr, setIsEditingPr] = useState(false);
  const [customPrTitle, setCustomPrTitle] = useState('');
  const [customPrBody, setCustomPrBody] = useState('');
  
  const consoleEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchRun = async () => {
      try {
        const res = await fetch(`${API_URL}/runs/${id}`);
        const data = await res.json();
        setRun(data);
      } catch (err) {
        console.error('Failed to fetch run:', err);
      }
    };

    fetchRun();
    const interval = setInterval(() => {
      if (run?.status !== 'Complete' && run?.status !== 'Failed') {
        fetchRun();
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [id, run?.status]);

  useEffect(() => {
    consoleEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    
    // Check if PR URL exists in logs
    if (run) {
      const prLog = run.logs.find(l => l.includes('Successfully raised PR:'));
      if (prLog) {
        const urlMatch = prLog.match(/https:\/\/github\.com\/\S+/);
        if (urlMatch) setPrUrl(urlMatch[0]);
      }
      
      // Initialize edit fields when Complete
      if (run.status === 'Complete' && !customPrTitle && run.prTitle) {
        setCustomPrTitle(run.prTitle);
        setCustomPrBody(run.prBody || '');
      }
    }
  }, [run?.logs, run?.status]);

  if (!run) return <div>Loading run details...</div>;

  const isActive = run.status !== 'Complete' && run.status !== 'Failed';

  const handleRaisePR = async () => {
    setRaisingPr(true);
    try {
      const res = await fetch(`${API_URL}/runs/${id}/pr`, { 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: customPrTitle, body: customPrBody })
      });
      const data = await res.json();
      if (res.ok) {
        setPrUrl(data.prUrl);
        setIsEditingPr(false);
      } else {
        alert('Failed to raise PR: ' + data.error);
      }
    } catch (err) {
      alert('Error raising PR. Check console.');
    }
    setRaisingPr(false);
  };

  const currentPhaseIndex = run.status === 'Failed' 
    ? -1 
    : PHASES.indexOf(run.status);

  return (
    <div className="animate-fade-in">
      <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', color: 'var(--primary)', textDecoration: 'none', marginBottom: '1.5rem', fontWeight: 500 }}>
        <ArrowLeft size={18} /> Back to Dashboard
      </Link>

      <div className="glass-panel" style={{ marginBottom: '2rem' }}>
        <div className="run-details-header">
          <h2 style={{ margin: 0 }}>Agent Run Details</h2>
          <div className="status-indicator">
            {isActive ? <Activity size={20} color="var(--primary)" /> : 
             run.status === 'Complete' ? <CheckCircle size={20} color="var(--success)" /> : 
             <XCircle size={20} color="var(--error)" />}
            <span style={{ fontWeight: 600 }}>{run.status}</span>
          </div>
        </div>
        <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>Target: <a href={run.issueUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--primary)' }}>{run.issueUrl}</a></p>
        
        {/* Phase Tracker */}
        <div className="phase-tracker">
          {PHASES.map((phase, idx) => {
            const isCompleted = currentPhaseIndex >= idx || run.status === 'Complete';
            const isCurrent = currentPhaseIndex === idx && isActive;
            return (
              <div key={phase} className={`phase-item ${isCompleted ? 'completed' : ''} ${isCurrent ? 'active' : ''}`}>
                <div className="phase-icon">
                  {isCompleted ? <CheckCircle size={14} /> : (idx + 1)}
                </div>
                <span className="phase-label">{phase}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="main-content">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h3><Code size={18} style={{ display: 'inline', verticalAlign: 'text-bottom' }}/> Live Console</h3>
          <div className="console">
            {run.logs.map((log, idx) => (
              <div key={idx} className={`console-line ${log.toLowerCase().includes('error') || log.toLowerCase().includes('fail') ? 'error' : log.includes('✓') ? 'info' : ''}`}>
                {log}
              </div>
            ))}
            <div ref={consoleEndRef} />
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h3>Pull Request Output</h3>
          <div className="glass-panel" style={{ minHeight: '400px', display: 'flex', flexDirection: 'column' }}>
            {run.status !== 'Complete' ? (
              <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', flexDirection: 'column', gap: '1rem' }}>
                <Activity size={32} className={isActive ? 'pulse' : ''} />
                {isActive ? 'Waiting for agent to complete...' : 'No PR output available.'}
              </div>
            ) : (
              <div className="animate-fade-in" style={{ flex: 1 }}>
                <div className="pr-header">
                  <h4 style={{ color: 'var(--primary)', margin: 0, fontSize: '1.25rem' }}>
                    {isEditingPr ? 'Edit Pull Request' : customPrTitle}
                  </h4>
                  
                  {prUrl ? (
                    <a href={prUrl} target="_blank" rel="noreferrer" className="pr-link-btn">
                      <ExternalLink size={16} /> View on GitHub
                    </a>
                  ) : (
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      {!isEditingPr ? (
                        <>
                          <button onClick={() => setIsEditingPr(true)} className="secondary" style={{ padding: '0.5rem 1rem' }}>
                            <Edit3 size={16} /> Edit
                          </button>
                          <button onClick={handleRaisePR} disabled={raisingPr} className="raise-pr-btn" style={{ padding: '0.5rem 1rem' }}>
                            <GitPullRequest size={16} /> {raisingPr ? 'Raising PR...' : 'Raise Live PR'}
                          </button>
                        </>
                      ) : (
                        <>
                          <button onClick={() => {
                            setIsEditingPr(false);
                            setCustomPrTitle(run.prTitle || '');
                            setCustomPrBody(run.prBody || '');
                          }} className="secondary" style={{ padding: '0.5rem 1rem' }}>
                            <XCircle size={16} /> Cancel
                          </button>
                          <button onClick={handleRaisePR} disabled={raisingPr} className="raise-pr-btn" style={{ padding: '0.5rem 1rem' }}>
                            <Save size={16} /> {raisingPr ? 'Raising PR...' : 'Save & Raise PR'}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
                
                {isEditingPr && !prUrl ? (
                  <div className="pr-editor">
                    <input 
                      type="text" 
                      value={customPrTitle} 
                      onChange={(e) => setCustomPrTitle(e.target.value)} 
                      placeholder="Pull Request Title"
                    />
                    <textarea 
                      value={customPrBody} 
                      onChange={(e) => setCustomPrBody(e.target.value)}
                      placeholder="Pull Request Description"
                    />
                  </div>
                ) : (
                  <div style={{ whiteSpace: 'pre-wrap', marginBottom: '2rem', color: 'var(--text-muted)', fontSize: '0.9rem', backgroundColor: 'rgba(0,0,0,0.2)', padding: '1rem', borderRadius: '8px' }}>
                    {customPrBody}
                  </div>
                )}
                
                <h4>Code Changes (Diff)</h4>
                <div style={{ marginTop: '1rem', borderRadius: '8px', overflow: 'hidden' }}>
                  <SyntaxHighlighter language="diff" style={vscDarkPlus} customStyle={{ margin: 0, borderRadius: '8px' }}>
                    {run.diff || 'No diff generated'}
                  </SyntaxHighlighter>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Main App Component
// ============================================================================
function App() {
  return (
    <Router>
      <div className="app-container">
        <header className="header">
          <div className="logo">
            <svg height="36" viewBox="0 0 16 16" version="1.1" width="36" aria-hidden="true" fill="var(--primary)">
              <path fillRule="evenodd" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"></path>
            </svg> 
            <div>
              <div style={{ lineHeight: 1.1 }}>Agentic AI</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--primary)', fontWeight: 500 }}>Go Contributor (MERN)</div>
            </div>
          </div>
          <div>
            <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem' }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--success)' }}></span>
                System Online
              </span>
            </div>
          </div>
        </header>

        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/run/:id" element={<RunDetails />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
