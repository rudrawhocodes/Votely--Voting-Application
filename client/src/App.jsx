import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate, Link, useNavigate, useParams } from 'react-router-dom';
import { QrCode, Plus, BarChart2, LogOut, User, Home, Search, ChevronRight, Clock, CheckCircle, AlertCircle, Settings as SettingsIcon, LayoutGrid, List, ArrowLeft, Copy, Share2, Loader2 } from 'lucide-react';

// --- Design System Constants ---
const btnPrimary = "bg-accent text-white px-5 py-2.5 rounded-full font-medium text-sm transition-colors duration-150 hover:bg-accent-hover hover:shadow-elevated active:scale-[0.98] inline-flex items-center gap-2";
const btnSecondary = "bg-white text-text-primary px-5 py-2.5 rounded-full font-medium text-sm border border-border transition-colors duration-150 hover:bg-gray-50 active:scale-[0.98] inline-flex items-center gap-2";
const btnGhost = "text-text-secondary px-3 py-2 rounded-lg font-medium text-sm transition-colors duration-150 hover:bg-gray-100 hover:text-text-primary inline-flex items-center gap-2";
const inputField = "w-full px-4 py-3 rounded-xl bg-white border border-border text-text-primary placeholder:text-text-tertiary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent transition-colors duration-150";
const card = "bg-surface rounded-2xl shadow-card border border-border/50 p-6 transition-colors duration-150";
const cardHover = "card hover:shadow-elevated cursor-pointer";

const API_BASE = (import.meta.env.VITE_API_URL || 'https://votely-voting-application.onrender.com').replace(/\/$/, '');

let csrfTokenCache = null;
async function getCsrfToken() {
  if (csrfTokenCache) return csrfTokenCache;
  const res = await fetch(`${API_BASE}/api/csrf-token`, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to obtain CSRF token');
  const data = await res.json();
  csrfTokenCache = data.csrfToken;
  return csrfTokenCache;
}

const api = {
  async fetch(url, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const headers = { 'Content-Type': 'application/json', ...options.headers };
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      headers['X-CSRF-Token'] = await getCsrfToken();
    }
    const fullUrl = url.startsWith('http') ? url : `${API_BASE}${url.startsWith('/') ? '' : '/'}${url}`;
    const res = await fetch(fullUrl, { ...options, credentials: 'include', headers });
    if (res.status === 403) {
      // token may have rotated; retry once
      csrfTokenCache = null;
      if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
        headers['X-CSRF-Token'] = await getCsrfToken();
        const retryRes = await fetch(fullUrl, { ...options, credentials: 'include', headers });
        if (!retryRes.ok) {
          const err = await retryRes.json().catch(() => ({}));
          throw new Error(err.message || 'API Error');
        }
        return retryRes.json();
      }
    }
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'API Error');
    }
    return res.json();
  }
};

// --- Reusable Components ---

const Navbar = ({ user, onLogout }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <nav className="bg-white/80 backdrop-blur-xl sticky top-0 z-50 border-b border-border/50">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
        <Link to="/" className="text-xl font-semibold tracking-tight text-text-primary">Votely</Link>
        <div className="hidden md:flex items-center gap-1">
          {user ? (
            <>
              <Link to="/dashboard" className={btnGhost}><Home size={18} strokeWidth={1.5} /> Dashboard</Link>
              <Link to="/explore" className={btnGhost}><Search size={18} strokeWidth={1.5} /> Explore</Link>
              <Link to="/polls" className={btnGhost}><List size={18} strokeWidth={1.5} /> My Polls</Link>
              <Link to="/create" className={btnPrimary}><Plus size={18} strokeWidth={1.5} /> Create Poll</Link>
              <button onClick={onLogout} className={btnGhost}><LogOut size={18} strokeWidth={1.5} /></button>
            </>
          ) : (
            <>
              <Link to="/login" className={btnGhost}>Log in</Link>
              <Link to="/register" className={btnPrimary}>Sign up</Link>
            </>
          )}
        </div>
        <button className="md:hidden p-2" onClick={() => setMobileOpen(!mobileOpen)}>
          <LayoutGrid size={16} strokeWidth={1.5} className="text-text-primary" />
        </button>
      </div>
      {mobileOpen && (
        <div className="md:hidden bg-white border-t border-border px-6 py-4 space-y-2">
          {user ? (
            <>
              <Link to="/dashboard" className="block py-2 text-text-primary font-medium" onClick={() => setMobileOpen(false)}>Dashboard</Link>
              <Link to="/explore" className="block py-2 text-text-primary font-medium" onClick={() => setMobileOpen(false)}>Explore</Link>
              <Link to="/polls" className="block py-2 text-text-primary font-medium" onClick={() => setMobileOpen(false)}>My Polls</Link>
              <Link to="/create" className="block py-2 text-accent font-medium" onClick={() => setMobileOpen(false)}>Create Poll</Link>
              <button onClick={() => { onLogout(); setMobileOpen(false); }} className="block py-2 text-text-secondary font-medium">Log out</button>
            </>
          ) : (
            <>
              <Link to="/login" className="block py-2 text-text-primary font-medium" onClick={() => setMobileOpen(false)}>Log in</Link>
              <Link to="/register" className="block py-2 text-accent font-medium" onClick={() => setMobileOpen(false)}>Sign up</Link>
            </>
          )}
        </div>
      )}
    </nav>
  );
};

const EmptyState = ({ title, description, actionLabel, onAction }) => (
  <div className="text-center py-16 px-6">
    <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
      <BarChart2 size={16} strokeWidth={1.5} className="text-text-tertiary" />
    </div>
    <h3 className="text-xl font-semibold text-text-primary mb-2">{title}</h3>
    <p className="text-text-secondary mb-6 max-w-md mx-auto">{description}</p>
    {actionLabel && <button onClick={onAction} className={btnPrimary}>{actionLabel}</button>}
  </div>
);

const Skeleton = ({ className }) => <div className={`skeleton ${className}`}></div>;

const Toast = ({ message, type, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 4000);
    return () => clearTimeout(timer);
  }, [onClose]);
  const colors = type === 'error' ? 'bg-red-50 text-error border-red-100' : 'bg-green-50 text-success border-green-100';
  const Icon = type === 'error' ? AlertCircle : CheckCircle;
  return (
    <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3 rounded-xl border shadow-elevated ${colors} animate-in fade-in slide-in-from-bottom-4`}>
      <Icon size={18} strokeWidth={1.5} />
      <span className="text-sm font-medium">{message}</span>
    </div>
  );
};

// --- Pages ---

const Landing = () => {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-bg">
      <section className="max-w-6xl mx-auto px-6 pt-24 pb-20 text-center">
        <h1 className="text-display text-text-primary mb-6">
          Make better decisions,<br />together.
        </h1>
        <p className="text-subheading text-text-secondary max-w-2xl mx-auto mb-10">
          Create beautiful polls, gather opinions, and make data-driven decisions.
          Built for teams and individuals who value clarity.
        </p>
        <div className="flex items-center justify-center gap-4">
          <button onClick={() => navigate('/register')} className={btnPrimary + " px-8 py-3.5 text-base"}>Get Started</button>
          <button onClick={() => navigate('/explore')} className={btnSecondary + " px-8 py-3.5 text-base"}>Explore Polls</button>
        </div>
      </section>
      <section className="max-w-6xl mx-auto px-6 py-20">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
            { title: 'Create in seconds', desc: 'Set up a poll with multiple options in just a few clicks.' },
            { title: 'Real-time results', desc: 'Watch votes come in with live, beautiful visualizations.' },
            { title: 'Secure voting', desc: 'Every vote is authenticated and tamper-proof.' },
          ].map((f, i) => (
            <div key={i} className={card}>
              <h3 className="text-heading text-text-primary mb-2">{f.title}</h3>
              <p className="text-body text-text-secondary">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

const AuthForm = ({ type, onSuccess, setUser }) => {
  const [formData, setFormData] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const endpoint = type === 'login' ? '/api/auth/login' : '/api/auth/register';
      await api.fetch(endpoint, { method: 'POST', body: JSON.stringify(formData) });
      const data = await api.fetch('/api/auth/me');
      setUser(data.user);
      onSuccess();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-6">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-title text-text-primary mb-2">{type === 'login' ? 'Welcome back.' : 'Create your account.'}</h1>
          <p className="text-body text-text-secondary">{type === 'login' ? 'Sign in to continue to Votely.' : 'Get started with Votely in seconds.'}</p>
        </div>
        <div className={card}>
          {error && (
            <div className="bg-red-50 text-error p-3 rounded-xl mb-4 text-sm flex items-center gap-2 border border-red-100">
              <AlertCircle size={16} strokeWidth={1.5} /> {error}
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            {type === 'register' && (
              <div>
                <label className="block text-small font-medium text-text-secondary mb-1.5">Full Name</label>
                <input type="text" placeholder="Jane Doe" className={inputField} required
                  value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
              </div>
            )}
            <div>
              <label className="block text-small font-medium text-text-secondary mb-1.5">Email</label>
              <input type="email" placeholder="you@example.com" className={inputField} required
                value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
            </div>
            <div>
              <label className="block text-small font-medium text-text-secondary mb-1.5">Password</label>
              <input type="password" placeholder="••••••••" className={inputField} required
                value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} />
            </div>
            <button type="submit" className={`${btnPrimary} w-full justify-center py-3 mt-2`} disabled={loading}>
              {loading ? <Loader2 size={18} strokeWidth={1.5} className="animate-spin" /> : (type === 'login' ? 'Sign In' : 'Create Account')}
            </button>
          </form>
        </div>
        <p className="text-center text-small text-text-secondary mt-6">
          {type === 'login' ? "Don't have an account? " : "Already have an account? "}
          <Link to={type === 'login' ? '/register' : '/login'} className="text-accent font-medium hover:underline">
            {type === 'login' ? 'Sign up' : 'Log in'}
          </Link>
        </p>
      </div>
    </div>
  );
};

const Dashboard = ({ user }) => {
  const [polls, setPolls] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const load = async () => {
      try {
        const data = await api.fetch('/api/polls');
        setPolls(data.polls || []);
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    load();
  }, []);

  const totalVotes = polls.reduce((acc, p) => acc + p.options.reduce((a, o) => a + (o.votesCount || 0), 0), 0);

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      {/* Welcome Section */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
        <div>
          <h1 className="text-title text-text-primary mb-1">Dashboard</h1>
          <p className="text-body text-text-secondary">Your space to create polls, gather opinions, and make better decisions.</p>
        </div>
        <button onClick={() => navigate('/create')} className={btnPrimary + " px-6 py-3"}>
          <Plus size={18} strokeWidth={1.5} /> Create Poll
        </button>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-12">
        <div className={card}>
          <p className="text-small font-medium text-text-secondary mb-1">Total Polls</p>
          <p className="text-4xl font-bold text-text-primary">{loading ? '—' : polls.length}</p>
        </div>
        <div className={card}>
          <p className="text-small font-medium text-text-secondary mb-1">Total Votes</p>
          <p className="text-4xl font-bold text-text-primary">{loading ? '—' : totalVotes}</p>
        </div>
        <div className={card}>
          <p className="text-small font-medium text-text-secondary mb-1">Active Polls</p>
          <p className="text-4xl font-bold text-text-primary">{loading ? '—' : polls.filter(p => p.status === 'active').length}</p>
        </div>
      </div>

      {/* Recent Polls */}
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-heading text-text-primary">Recent Polls</h2>
        <Link to="/polls" className="text-small text-accent font-medium hover:underline">View all</Link>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1,2,3].map(i => <Skeleton key={i} className="h-20 w-full" />)}
        </div>
      ) : polls.length === 0 ? (
        <EmptyState
          title="No polls yet"
          description="Create your first poll to start gathering opinions and making data-driven decisions."
          actionLabel="Create Poll"
          onAction={() => navigate('/create')}
        />
      ) : (
        <div className="space-y-3">
          {polls.slice(0, 8).map(poll => (
            <Link key={poll._id} to={`/poll/${poll._id}`} className={`${cardHover} flex items-center justify-between group`}>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-text-primary truncate">{poll.title}</h3>
                <div className="flex items-center gap-4 mt-1 text-small text-text-secondary">
                  <span className="flex items-center gap-1"><Clock size={14} strokeWidth={1.5} /> {new Date(poll.createdAt).toLocaleDateString()}</span>
                  <span>{poll.options.length} options</span>
                  <span>{poll.options.reduce((a, o) => a + (o.votesCount || 0), 0)} votes</span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className={`text-caption px-2.5 py-1 rounded-full font-medium ${poll.status === 'active' ? 'bg-green-50 text-success' : 'bg-gray-100 text-text-secondary'}`}>
                  {poll.status}
                </span>
                <ChevronRight size={18} strokeWidth={1.5} className="text-text-tertiary group-hover:text-accent transition-colors" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

const CreatePoll = () => {
  const [title, setTitle] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleOptionChange = (index, value) => {
    const newOpts = [...options];
    newOpts[index] = value;
    setOptions(newOpts);
  };

  const addOption = () => setOptions([...options, '']);
  const removeOption = (index) => {
    if (options.length <= 2) return;
    setOptions(options.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const validOpts = options.filter(o => o.trim() !== '');
      if (validOpts.length < 2) throw new Error('At least 2 options are required');
      if (!title.trim()) throw new Error('Please enter a question');
      const data = await api.fetch('/api/polls', { method: 'POST', body: JSON.stringify({ title, options: validOpts }) });
      navigate(`/poll/${data._id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-6 py-12">
      <button onClick={() => navigate(-1)} className={btnGhost + " mb-6 -ml-3"}>
        <ArrowLeft size={18} strokeWidth={1.5} /> Back
      </button>
      <h1 className="text-title text-text-primary mb-2">Create a Poll</h1>
      <p className="text-body text-text-secondary mb-8">Ask a question and gather votes from your audience.</p>

      {error && (
        <div className="bg-red-50 text-error p-3 rounded-xl mb-6 text-sm flex items-center gap-2 border border-red-100">
          <AlertCircle size={16} strokeWidth={1.5} /> {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className={card + " space-y-6"}>
        <div>
          <label className="block text-small font-medium text-text-secondary mb-2">Question</label>
          <input type="text" className={inputField} placeholder="What is your favorite color?" value={title} onChange={e => setTitle(e.target.value)} required />
        </div>
        <div>
          <label className="block text-small font-medium text-text-secondary mb-2">Options</label>
          <div className="space-y-3">
            {options.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input type="text" className={inputField} placeholder={`Option ${idx + 1}`} value={opt} onChange={e => handleOptionChange(idx, e.target.value)} required />
                {options.length > 2 && (
                  <button type="button" onClick={() => removeOption(idx)} className="text-text-tertiary hover:text-error p-2 rounded-lg hover:bg-red-50 transition-colors flex-shrink-0">✕</button>
                )}
              </div>
            ))}
          </div>
          <button type="button" onClick={addOption} className="mt-3 text-accent text-sm font-medium hover:underline inline-flex items-center gap-1">
            <Plus size={16} strokeWidth={1.5} /> Add option
          </button>
        </div>
        <div className="pt-4 border-t border-border">
          <button type="submit" className={`${btnPrimary} w-full justify-center py-3`} disabled={loading}>
            {loading ? <Loader2 size={18} strokeWidth={1.5} className="animate-spin" /> : 'Create Poll'}
          </button>
        </div>
      </form>
    </div>
  );
};

const PollDetail = () => {
  const { id } = useParams();
  const [poll, setPoll] = useState(null);
  const [selected, setSelected] = useState([]);
  const [voted, setVoted] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const load = async () => {
      try {
        const data = await api.fetch(`/api/polls/${id}`);
        setPoll(data);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  const handleVote = async () => {
    if (selected.length === 0) return;
    try {
      await api.fetch(`/api/polls/${id}/vote`, { method: 'POST', body: JSON.stringify({ optionIds: selected }) });
      setVoted(true);
      const data = await api.fetch(`/api/polls/${id}`);
      setPoll(data);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) return (
    <div className="max-w-2xl mx-auto px-6 py-12">
      <Skeleton className="h-8 w-64 mb-4" />
      <Skeleton className="h-5 w-32 mb-8" />
      <Skeleton className="h-64 w-full" />
    </div>
  );

  if (error) return (
    <div className="max-w-2xl mx-auto px-6 py-12 text-center">
      <AlertCircle size={16} strokeWidth={1.5} className="text-error mx-auto mb-4" />
      <h2 className="text-heading text-text-primary mb-2">Poll not found</h2>
      <p className="text-text-secondary mb-6">{error}</p>
      <button onClick={() => navigate('/')} className={btnSecondary}>Go Home</button>
    </div>
  );

  if (!poll) return null;

  const totalVotes = poll.options.reduce((acc, o) => acc + (o.votesCount || 0), 0);

  return (
    <div className="max-w-2xl mx-auto px-6 py-12">
      <button onClick={() => navigate(-1)} className={btnGhost + " mb-6 -ml-3"}>
        <ArrowLeft size={18} strokeWidth={1.5} /> Back
      </button>

      <div className="mb-8">
        <h1 className="text-title text-text-primary mb-2">{poll.title}</h1>
        <div className="flex items-center gap-4 text-small text-text-secondary">
          <span className="flex items-center gap-1"><Clock size={14} strokeWidth={1.5} /> {new Date(poll.createdAt).toLocaleDateString()}</span>
          <span>{totalVotes} votes</span>
          <span className={`px-2.5 py-0.5 rounded-full font-medium ${poll.status === 'active' ? 'bg-green-50 text-success' : 'bg-gray-100 text-text-secondary'}`}>
            {poll.status}
          </span>
        </div>
      </div>

      {!voted ? (
        <div className={card + " space-y-3"}>
          {poll.options.map(opt => (
            <label key={opt._id} className="flex items-center gap-3 p-4 rounded-xl border border-border hover:border-accent/30 hover:bg-accent-light/30 cursor-pointer transition-colors duration-150">
              <input
                type="radio"
                name="vote"
                className="w-5 h-5 text-accent accent-accent"
                onChange={() => setSelected([opt._id])}
                checked={selected.includes(opt._id)}
              />
              <span className="font-medium text-text-primary">{opt.text}</span>
            </label>
          ))}
          <div className="pt-4">
            <button onClick={handleVote} className={`${btnPrimary} w-full justify-center py-3`} disabled={selected.length === 0}>
              Submit Vote
            </button>
            {error && <p className="text-error text-sm text-center mt-3">{error}</p>}
          </div>
        </div>
      ) : (
        <div className={card + " space-y-6"}>
          <div className="text-center pb-4 border-b border-border">
            <div className="inline-flex items-center gap-2 bg-green-50 text-success px-4 py-2 rounded-full font-medium text-sm mb-3">
              <CheckCircle size={16} strokeWidth={1.5} /> Vote recorded
            </div>
            <h2 className="text-heading text-text-primary">Results</h2>
          </div>

          <div className="space-y-5">
            {poll.options.map(opt => {
              const pct = totalVotes > 0 ? Math.round((opt.votesCount / totalVotes) * 100) : 0;
              return (
                <div key={opt._id} className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-text-primary">{opt.text}</span>
                    <span className="text-text-secondary">{opt.votesCount} votes ({pct}%)</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                    <div className="bg-accent h-2 rounded-full transition-all duration-500 ease-out" style={{ width: `${pct}%` }}></div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-border flex items-center justify-center gap-4">
            <button onClick={handleCopy} className={btnGhost}>
              {copied ? <CheckCircle size={16} strokeWidth={1.5} className="text-success" /> : <Copy size={16} strokeWidth={1.5} />}
              {copied ? 'Copied!' : 'Copy Link'}
            </button>
            <button className={btnGhost} onClick={() => {
              if (navigator.share) {
                navigator.share({ title: poll.title, url: window.location.href });
              } else {
                handleCopy();
              }
            }}>
              <Share2 size={16} strokeWidth={1.5} /> Share
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const Explore = () => {
  const [polls, setPolls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const load = async () => {
      try {
        const data = await api.fetch(`/api/polls?search=${encodeURIComponent(search)}`);
        setPolls(data.polls || []);
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    const timer = setTimeout(load, 300);
    return () => clearTimeout(timer);
  }, [search]);

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <div className="mb-8">
        <h1 className="text-title text-text-primary mb-2">Explore Polls</h1>
        <p className="text-body text-text-secondary">Discover polls created by the community.</p>
      </div>

      <div className="mb-8">
        <div className="relative max-w-md">
          <Search size={18} strokeWidth={1.5} className="absolute left-4 top-1/2 -translate-y-1/2 text-text-tertiary" />
          <input
            type="text"
            placeholder="Search polls..."
            className={inputField + " pl-11"}
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1,2,3,4].map(i => <Skeleton key={i} className="h-20 w-full" />)}
        </div>
      ) : polls.length === 0 ? (
        <EmptyState title="No polls found" description="Try a different search term or create your own poll." actionLabel="Create Poll" onAction={() => navigate('/create')} />
      ) : (
        <div className="space-y-3">
          {polls.map(poll => (
            <Link key={poll._id} to={`/poll/${poll._id}`} className={`${cardHover} flex items-center justify-between group`}>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-text-primary truncate">{poll.title}</h3>
                <div className="flex items-center gap-4 mt-1 text-small text-text-secondary">
                  <span>By {poll.creator?.name || 'Anonymous'}</span>
                  <span>{poll.options.length} options</span>
                  <span>{poll.options.reduce((a, o) => a + (o.votesCount || 0), 0)} votes</span>
                </div>
              </div>
              <ChevronRight size={18} strokeWidth={1.5} className="text-text-tertiary group-hover:text-accent transition-colors flex-shrink-0" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

const MyPolls = ({ user }) => {
  const [polls, setPolls] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const load = async () => {
      try {
        const data = await api.fetch('/api/polls/user/mine');
        setPolls(data || []);
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    load();
  }, []);

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-title text-text-primary mb-1">My Polls</h1>
          <p className="text-body text-text-secondary">Manage polls you've created.</p>
        </div>
        <button onClick={() => navigate('/create')} className={btnPrimary}><Plus size={18} strokeWidth={1.5} /> Create Poll</button>
      </div>

      {loading ? (
        <div className="space-y-4">{[1,2,3].map(i => <Skeleton key={i} className="h-20 w-full" />)}</div>
      ) : polls.length === 0 ? (
        <EmptyState title="No polls created yet" description="Create your first poll to start gathering opinions." actionLabel="Create Poll" onAction={() => navigate('/create')} />
      ) : (
        <div className="space-y-3">
          {polls.map(poll => (
            <Link key={poll._id} to={`/poll/${poll._id}`} className={`${cardHover} flex items-center justify-between group`}>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-text-primary truncate">{poll.title}</h3>
                <div className="flex items-center gap-4 mt-1 text-small text-text-secondary">
                  <span className="flex items-center gap-1"><Clock size={14} strokeWidth={1.5} /> {new Date(poll.createdAt).toLocaleDateString()}</span>
                  <span>{poll.options.length} options</span>
                  <span>{poll.options.reduce((a, o) => a + (o.votesCount || 0), 0)} votes</span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className={`text-caption px-2.5 py-1 rounded-full font-medium ${poll.status === 'active' ? 'bg-green-50 text-success' : 'bg-gray-100 text-text-secondary'}`}>
                  {poll.status}
                </span>
                <ChevronRight size={18} strokeWidth={1.5} className="text-text-tertiary group-hover:text-accent transition-colors" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

const Profile = ({ user }) => (
  <div className="max-w-2xl mx-auto px-6 py-12">
    <h1 className="text-title text-text-primary mb-8">Profile</h1>
    <div className={card + " space-y-6"}>
      <div className="flex items-center gap-4">
        <div className="w-16 h-16 bg-accent-light rounded-full flex items-center justify-center">
          <User size={16} strokeWidth={1.5} className="text-accent" />
        </div>
        <div>
          <h2 className="text-heading text-text-primary">{user?.name || 'User'}</h2>
          <p className="text-body text-text-secondary">{user?.email || ''}</p>
        </div>
      </div>
      <div className="border-t border-border pt-6">
        <p className="text-small text-text-tertiary">Member since {new Date().toLocaleDateString()}</p>
      </div>
    </div>
  </div>
);

const Settings = () => (
  <div className="max-w-2xl mx-auto px-6 py-12">
    <h1 className="text-title text-text-primary mb-8">Settings</h1>
    <div className={card + " space-y-6"}>
      <div>
        <h3 className="font-semibold text-text-primary mb-1">Notifications</h3>
        <p className="text-small text-text-secondary mb-3">Manage how you receive notifications.</p>
        <label className="flex items-center gap-3 cursor-pointer">
          <input type="checkbox" className="w-5 h-5 rounded accent-accent" defaultChecked />
          <span className="text-body text-text-primary">Email notifications for new votes</span>
        </label>
      </div>
      <div className="border-t border-border pt-6">
        <h3 className="font-semibold text-text-primary mb-1">Danger Zone</h3>
        <p className="text-small text-text-secondary mb-3">Permanently delete your account and all data.</p>
        <button className="text-error text-sm font-medium hover:underline">Delete Account</button>
      </div>
    </div>
  </div>
);

const NotFound = () => (
  <div className="min-h-[60vh] flex items-center justify-center px-6">
    <div className="text-center">
      <p className="text-8xl font-bold text-text-tertiary/30 mb-4">404</p>
      <h1 className="text-title text-text-primary mb-2">Page not found</h1>
      <p className="text-body text-text-secondary mb-6">The page you're looking for doesn't exist or has been moved.</p>
      <Link to="/" className={btnPrimary}>Go Home</Link>
    </div>
  </div>
);

// --- Main App ---

export default function App() {
  const [user, setUser] = useState(null);
  const [toast, setToast] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const data = await api.fetch('/api/auth/me');
        setUser(data.user);
      } catch (e) {
        setUser(null);
      }
    };
    checkAuth();
  }, []);

  const handleLogout = async () => {
    await api.fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setUser(null);
    navigate('/');
    setToast({ message: 'Logged out successfully', type: 'success' });
  };

  const showToast = (message, type = 'success') => setToast({ message, type });

  return (
    <div className="min-h-screen bg-bg">
      <Navbar user={user} onLogout={handleLogout} />
      <main>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<AuthForm type="login" onSuccess={() => navigate('/dashboard')} setUser={setUser} />} />
          <Route path="/register" element={<AuthForm type="register" onSuccess={() => navigate('/dashboard')} setUser={setUser} />} />
          <Route path="/dashboard" element={user ? <Dashboard user={user} /> : <Navigate to="/login" />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/create" element={user ? <CreatePoll /> : <Navigate to="/login" />} />
          <Route path="/poll/:id" element={<PollDetail />} />
          <Route path="/polls" element={user ? <MyPolls user={user} /> : <Navigate to="/login" />} />
          <Route path="/profile" element={user ? <Profile user={user} /> : <Navigate to="/login" />} />
          <Route path="/settings" element={user ? <Settings /> : <Navigate to="/login" />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
