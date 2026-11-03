import { useState, useEffect } from 'react';
import { Shield, GitPullRequest, MessageSquare, Check, X, UserPlus, Users } from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export default function AdminPanel({ user }) {
  const [activeTab, setActiveTab] = useState('proposals'); // 'proposals' or 'manage_faculty'
  const [proposals, setProposals] = useState([]);
  const [facultyList, setFacultyList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedProposal, setSelectedProposal] = useState(null);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [commentVisibility, setCommentVisibility] = useState('l3_and_above');
  const [assigneeEmail, setAssigneeEmail] = useState('');
  
  // Faculty Creation State
  const [newFaculty, setNewFaculty] = useState({ full_name: '', email: '', password: '', role: 'level_2' });

  useEffect(() => {
    fetchProposals();
    fetchFaculty();
  }, [user]);

  const fetchProposals = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/proposals`, { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }});
      const data = await res.json();
      if (res.ok) setProposals(data.proposals || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchFaculty = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/faculty`, { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }});
      const data = await res.json();
      if (res.ok) setFacultyList(data.faculty || []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchComments = async (proposalId) => {
    try {
      const res = await fetch(`${API_BASE_URL}/proposals/${proposalId}/comments`, { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }});
      const data = await res.json();
      if (res.ok) setComments(data.comments || []);
    } catch (err) {
      console.error(err);
    }
  };

  const handleAssignProposal = async () => {
    if (!assigneeEmail) return alert('Please select a professor to assign this task.');
    try {
      const res = await fetch(`${API_BASE_URL}/proposals/${selectedProposal.id}/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify({ assigned_to_email: assigneeEmail }) // Backend infers target_role automatically
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      alert(data.message);
      setAssigneeEmail('');
      setSelectedProposal(null);
      fetchProposals();
    } catch (err) {
      alert(`Error: ${err.message}`);
    }
  };

  const handleCreateFaculty = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE_URL}/admin/faculty`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify(newFaculty)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      alert('Faculty account created successfully!');
      setNewFaculty({ full_name: '', email: '', password: '', role: 'level_2' });
      fetchFaculty();
    } catch (err) {
      alert(`Error: ${err.message}`);
    }
  };

  const handleFinalDecision = async (newStatus) => {
    const remarks = prompt(`Enter optional remarks for setting status to ${newStatus.toUpperCase()}:`);
    try {
      const res = await fetch(`${API_BASE_URL}/proposals/${selectedProposal.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify({ status: newStatus, remarks })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      alert(data.message);
      setSelectedProposal(null);
      fetchProposals();
    } catch (err) {
      alert(`Error: ${err.message}`);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    try {
      const res = await fetch(`${API_BASE_URL}/proposals/${selectedProposal.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify({ comment: newComment, visibility: user.role === 'level_1' ? commentVisibility : (user.role === 'level_2' ? 'l2_and_above' : 'l3_and_above') })
      });
      if (!res.ok) throw new Error('Failed to post comment');
      setNewComment('');
      fetchComments(selectedProposal.id);
    } catch (err) {
      alert(`Error: ${err.message}`);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      
      {/* Navigation for Level 1 */}
      {user.role === 'level_1' && (
        <div className="flex border-b border-gray-200 bg-white px-4 rounded-t-lg shadow-sm">
          <button onClick={() => setActiveTab('proposals')} className={`py-4 px-6 text-sm font-medium border-b-2 transition-colors ${activeTab === 'proposals' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            Department Proposals
          </button>
          <button onClick={() => setActiveTab('manage_faculty')} className={`py-4 px-6 text-sm font-medium border-b-2 transition-colors ${activeTab === 'manage_faculty' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            Manage Faculty Accounts
          </button>
        </div>
      )}

      {/* FACULTY MANAGEMENT TAB */}
      {activeTab === 'manage_faculty' && user.role === 'level_1' && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 space-y-6">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2"><UserPlus className="w-5 h-5 text-blue-600"/> Create Faculty Access</h3>
          
          <form onSubmit={handleCreateFaculty} className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-gray-50 p-4 rounded border border-gray-200">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Full Name</label>
              <input type="text" value={newFaculty.full_name} onChange={(e) => setNewFaculty({...newFaculty, full_name: e.target.value})} required className="w-full px-3 py-2 border rounded text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Email Address</label>
              <input type="email" value={newFaculty.email} onChange={(e) => setNewFaculty({...newFaculty, email: e.target.value})} required className="w-full px-3 py-2 border rounded text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Password</label>
              <input type="password" value={newFaculty.password} onChange={(e) => setNewFaculty({...newFaculty, password: e.target.value})} required className="w-full px-3 py-2 border rounded text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Faculty Role</label>
              <select value={newFaculty.role} onChange={(e) => setNewFaculty({...newFaculty, role: e.target.value})} className="w-full px-3 py-2 border rounded text-sm bg-white">
                <option value="level_2">Level 2 (Lead Professor)</option>
                <option value="level_3">Level 3 (Technical Reviewer)</option>
              </select>
            </div>
            <div className="md:col-span-2 pt-2">
              <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded text-sm font-medium hover:bg-blue-700">Create Account</button>
            </div>
          </form>

          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2 mt-8 border-t pt-6"><Users className="w-5 h-5 text-blue-600"/> Active Faculty Members</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {facultyList.map(f => (
              <div key={f.id} className="p-4 border rounded shadow-sm bg-white">
                <p className="font-bold text-gray-900 text-sm">{f.full_name}</p>
                <p className="text-xs text-gray-500">{f.email}</p>
                <span className="mt-2 inline-block px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 text-[10px] rounded font-semibold uppercase">{f.role.replace('_', ' ')}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PROPOSALS TAB */}
      {activeTab === 'proposals' && (
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-6 space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold text-gray-900">Review Queue</h3>
          </div>

          {loading ? (
            <div className="py-8 text-center text-gray-500 text-sm">Querying assigned proposals...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Title & ID</th>
                    <th className="py-3 px-4">Applicant</th>
                    <th className="py-3 px-4">Current Stage</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {proposals.map((prop) => (
                    <tr key={prop.id} className="hover:bg-gray-50">
                      <td className="py-3.5 px-4 font-medium text-gray-900">
                        <div>{prop.title}</div><span className="text-xs text-gray-400">{prop.id.substring(0, 8)}</span>
                      </td>
                      <td className="py-3.5 px-4 text-gray-600">{prop.student_name}</td>
                      <td className="py-3.5 px-4 text-gray-700 font-medium">{prop.current_stage}</td>
                      <td className="py-3.5 px-4"><span className="px-2.5 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200 uppercase">{prop.status}</span></td>
                      <td className="py-3.5 px-4 text-right"><button onClick={() => { setSelectedProposal(prop); fetchComments(prop.id); }} className="bg-blue-600 text-white px-3 py-1 rounded text-xs hover:bg-blue-700 font-medium">Review</button></td>
                    </tr>
                  ))}
                  {proposals.length === 0 && <tr><td colSpan="5" className="py-8 text-center text-gray-400 text-sm">No proposals in queue.</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* MODAL: PROPOSAL DETAILS & ACTIONS */}
      {selectedProposal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-3xl w-full p-6 space-y-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start border-b pb-4">
              <div><h3 className="text-lg font-bold text-gray-900">{selectedProposal.title}</h3><p className="text-xs text-gray-500">Applicant: {selectedProposal.student_name}</p></div>
              <button onClick={() => setSelectedProposal(null)} className="text-gray-400 hover:text-gray-600 font-bold">✕</button>
            </div>

            <div className="bg-gray-50 p-4 rounded border text-sm space-y-1"><span className="font-semibold text-gray-700">Abstract:</span><p className="text-gray-600">{selectedProposal.abstract}</p></div>

            {/* DYNAMIC ASSIGNMENT BLOCK */}
            {(user.role === 'level_1' || user.role === 'level_2') && (
              <div className="p-4 bg-blue-50/50 rounded-lg border border-blue-200 space-y-3">
                <h4 className="text-xs font-bold text-blue-900 uppercase tracking-wider flex items-center gap-1"><GitPullRequest className="w-4 h-4 text-blue-600" /> Delegate Proposal Down Hierarchy</h4>
                <div className="flex items-center gap-3">
                  <select value={assigneeEmail} onChange={(e) => setAssigneeEmail(e.target.value)} className="flex-1 px-3 py-2 border rounded text-xs bg-white outline-none">
                    <option value="">Select Faculty Member...</option>
                    {facultyList.filter(f => user.role === 'level_1' ? true : f.role === 'level_3').map(f => (
                      <option key={f.id} value={f.email}>{f.full_name} ({f.role.replace('_', ' ').toUpperCase()})</option>
                    ))}
                  </select>
                  {/* Single Unified Assign Button */}
                  <button onClick={handleAssignProposal} className="bg-gray-800 text-white px-4 py-2 rounded text-xs font-medium hover:bg-gray-900">
                    Assign Task
                  </button>
                </div>

                {user.role === 'level_1' && (
                  <div className="pt-3 border-t border-blue-200 flex items-center justify-between">
                    <span className="text-xs font-semibold text-gray-700">Final Department Decision:</span>
                    <div className="flex gap-2">
                      <button onClick={() => handleFinalDecision('approved')} className="bg-green-600 text-white px-3 py-1.5 rounded text-xs font-medium flex items-center gap-1 hover:bg-green-700"><Check className="w-3.5 h-3.5" /> Approve</button>
                      <button onClick={() => handleFinalDecision('rejected')} className="bg-red-600 text-white px-3 py-1.5 rounded text-xs font-medium flex items-center gap-1 hover:bg-red-700"><X className="w-3.5 h-3.5" /> Reject</button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* CONFIDENTIAL COMMENTS SECTION */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1"><MessageSquare className="w-4 h-4 text-blue-600" /> Internal Reviews</h4>
              <div className="space-y-2 max-h-48 overflow-y-auto p-1">
                {comments.map((c) => (
                  <div key={c.id} className="p-3 rounded border text-xs bg-gray-50 space-y-1">
                    <div className="flex justify-between text-gray-500 font-semibold"><span>{c.author_name} ({c.author_role.toUpperCase()})</span><span className="text-[10px] bg-gray-200 px-1.5 py-0.5 rounded">Scope: {c.visibility}</span></div>
                    <p className="text-gray-800">{c.comment}</p>
                  </div>
                ))}
              </div>
              <form onSubmit={handleAddComment} className="space-y-2 pt-2 border-t">
                <div className="flex gap-2">
                  <input type="text" placeholder="Write internal review note..." value={newComment} onChange={(e) => setNewComment(e.target.value)} className="flex-1 px-3 py-1.5 border rounded text-xs outline-none focus:border-blue-500" />
                  <button type="submit" className="bg-blue-600 text-white px-4 py-1.5 rounded text-xs font-medium hover:bg-blue-700">Post Note</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}