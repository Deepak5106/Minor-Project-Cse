import { useState, useEffect } from 'react';
import { LogOut, User, LayoutDashboard, ShieldCheck, GraduationCap, Building2 } from 'lucide-react';
import StudentPanel from './StudentPanel';
import AdminPanel from './AdminPanel';

const API_BASE_URL = 'https://minor-project-cse-backend.onrender.com' || 'http://localhost:5000/api';

export default function App() {
  const [currentRoute, setCurrentRoute] = useState('login');
  const [portalType, setPortalType] = useState('student'); // 'student' or 'faculty'
  const [authMode, setAuthMode] = useState('login'); // 'login' or 'register'
  
  const [user, setUser] = useState(null);
  const [formData, setFormData] = useState({ email: '', password: '', full_name: '', student_id: '' });
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');
    if (token && storedUser) {
      const parsedUser = JSON.parse(storedUser);
      setUser(parsedUser);
      setCurrentRoute(parsedUser.role === 'student' ? 'student' : 'admin');
    }
  }, []);

  const handleInputChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setLoading(true);

    const endpoint = authMode === 'login' ? '/auth/login' : '/auth/register';
    const payload = authMode === 'login' 
      ? { email: formData.email, password: formData.password }
      : { ...formData, role: 'student' }; // UI Registration is strictly for students

    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Authentication failed');

      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      
      setUser(data.user);
      setCurrentRoute(data.user.role === 'student' ? 'student' : 'admin');
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    setUser(null);
    setCurrentRoute('login');
    setFormData({ email: '', password: '', full_name: '', student_id: '' });
  };

  if (currentRoute === 'student') return (
    <div className="min-h-screen bg-gray-50"><Header user={user} onLogout={handleLogout}/><main className="max-w-7xl mx-auto px-4 py-8"><StudentPanel /></main></div>
  );
  
  if (currentRoute === 'admin') return (
    <div className="min-h-screen bg-gray-50"><Header user={user} onLogout={handleLogout}/><main className="max-w-7xl mx-auto px-4 py-8"><AdminPanel user={user} /></main></div>
  );

  return (
    <div className="min-h-screen bg-gray-50 font-sans text-gray-900 flex flex-col items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <div className="mx-auto w-12 h-12 bg-blue-600 rounded-lg flex items-center justify-center mb-4 shadow-sm">
            <LayoutDashboard className="w-7 h-7 text-white" />
          </div>
          <h2 className="text-3xl font-extrabold text-gray-900">Proposal System</h2>
        </div>

        <div className="bg-white p-8 rounded-xl shadow-lg border border-gray-100">
          <div className="flex border-b border-gray-200 mb-6">
            <button
              onClick={() => { setPortalType('student'); setAuthMode('login'); setErrorMessage(''); }}
              className={`flex-1 py-3 text-sm font-semibold flex items-center justify-center gap-2 border-b-2 transition-colors ${portalType === 'student' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
            >
              <GraduationCap className="w-4 h-4" /> Student Portal
            </button>
            <button
              onClick={() => { setPortalType('faculty'); setAuthMode('login'); setErrorMessage(''); }}
              className={`flex-1 py-3 text-sm font-semibold flex items-center justify-center gap-2 border-b-2 transition-colors ${portalType === 'faculty' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
            >
              <Building2 className="w-4 h-4" /> Faculty Portal
            </button>
          </div>

          <h3 className="text-lg font-bold text-gray-900 text-center mb-1">
            {portalType === 'faculty' ? 'Faculty & Admin Sign In' : (authMode === 'login' ? 'Student Sign In' : 'Create Student Account')}
          </h3>
          <p className="text-xs text-gray-500 text-center mb-6">
            {portalType === 'faculty' ? 'Access departmental review panel.' : 'Manage your academic proposals.'}
          </p>

          {errorMessage && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded text-center">{errorMessage}</div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authMode === 'register' && portalType === 'student' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Full Name</label>
                  <input type="text" name="full_name" value={formData.full_name} onChange={handleInputChange} required className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none focus:border-blue-500" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Student ID (Roll Number)</label>
                  <input type="text" name="student_id" value={formData.student_id} onChange={handleInputChange} required className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none focus:border-blue-500" />
                </div>
              </>
            )}
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Email Address</label>
              <input type="email" name="email" value={formData.email} onChange={handleInputChange} required placeholder={portalType === 'faculty' ? "admin@pec.edu.in" : "student@pec.edu.in"} className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Password</label>
              <input type="password" name="password" value={formData.password} onChange={handleInputChange} required placeholder="••••••••" className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none focus:border-blue-500" />
            </div>

            <button type="submit" disabled={loading} className="w-full bg-blue-600 text-white py-2.5 px-4 rounded text-sm font-medium hover:bg-blue-700 transition-colors disabled:opacity-50">
              {loading ? 'Processing...' : (authMode === 'login' ? 'Sign In' : 'Sign Up')}
            </button>
          </form>

          {portalType === 'student' && (
            <div className="mt-4 text-center">
              <button type="button" onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')} className="text-xs font-medium text-blue-600 hover:text-blue-800">
                {authMode === 'login' ? "Don't have a student account? Sign up" : 'Already have an account? Sign in'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Reusable Header Component
function Header({ user, onLogout }) {
  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="bg-blue-600 p-1.5 rounded"><LayoutDashboard className="w-5 h-5 text-white" /></div>
          <span className="text-xl font-bold tracking-tight text-gray-900">Research Proposal System</span>
        </div>
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <User className="w-4 h-4" />
            <span className="font-medium text-gray-800">{user.full_name}</span>
            <span className="bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded text-xs font-semibold capitalize flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" /> {user.role.replace('_', ' ')}
            </span>
          </div>
          <button onClick={onLogout} className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-900 font-medium"><LogOut className="w-4 h-4" /> Logout</button>
        </div>
      </div>
    </header>
  );
}