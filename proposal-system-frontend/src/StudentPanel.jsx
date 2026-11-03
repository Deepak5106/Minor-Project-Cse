import { useState, useEffect } from 'react';
import { Send, FileText, Users, Plus, Trash2, Clock, CheckCircle2, AlertCircle, Eye } from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export default function StudentPanel() {
  const [activeTab, setActiveTab] = useState('track');
  const [submissionType, setSubmissionType] = useState('individual');
  const [proposals, setProposals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedProposal, setSelectedProposal] = useState(null);

  const [formData, setFormData] = useState({
    title: '',
    domain: '',
    abstract: '',
    methodology: '',
    expected_outcomes: '',
    references_text: '',
  });

  const [groupMembers, setGroupMembers] = useState([
    { name: '', studentId: '', email: '' }
  ]);

  const fetchProposals = async () => {
    setLoading(true);
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`${API_BASE_URL}/proposals`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setProposals(data.proposals || []);
      }
    } catch (err) {
      console.error('Failed to fetch proposals:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProposals();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleMemberChange = (index, field, value) => {
    const updated = [...groupMembers];
    updated[index][field] = value;
    setGroupMembers(updated);
  };

  const addGroupMember = () => {
    setGroupMembers([...groupMembers, { name: '', studentId: '', email: '' }]);
  };

  const removeGroupMember = (index) => {
    setGroupMembers(groupMembers.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    const token = localStorage.getItem('token');
    const payload = {
      ...formData,
      type: submissionType,
      group_members: submissionType === 'group' ? groupMembers : []
    };

    try {
      const res = await fetch(`${API_BASE_URL}/proposals`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Submission failed');

      alert('Proposal submitted successfully!');
      setFormData({ title: '', domain: '', abstract: '', methodology: '', expected_outcomes: '', references_text: '' });
      setGroupMembers([{ name: '', studentId: '', email: '' }]);
      
      await fetchProposals();
      setActiveTab('track');
    } catch (err) {
      alert(`Error: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'approved':
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800"><CheckCircle2 className="w-3.5 h-3.5" /> Approved</span>;
      case 'rejected':
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800"><AlertCircle className="w-3.5 h-3.5" /> Rejected</span>;
      case 'under_review':
      case 'assigned':
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800"><Clock className="w-3.5 h-3.5" /> Under Review</span>;
      default:
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800"><AlertCircle className="w-3.5 h-3.5" /> {status}</span>;
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex border-b border-gray-200 bg-white px-4 rounded-t-lg shadow-sm">
        <button
          onClick={() => setActiveTab('track')}
          className={`py-4 px-6 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'track' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          My Proposals ({proposals.length})
        </button>
        <button
          onClick={() => setActiveTab('submit')}
          className={`py-4 px-6 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'submit' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          + Submit New Proposal
        </button>
      </div>

      {activeTab === 'track' && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Submitted Research Proposals</h2>
            <p className="text-sm text-gray-500">Live data loaded directly from database.</p>
          </div>

          {loading ? (
            <div className="py-8 text-center text-gray-500 text-sm">Loading proposals from database...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Title</th>
                    <th className="py-3 px-4">Domain</th>
                    <th className="py-3 px-4">Submitted On</th>
                    <th className="py-3 px-4">Current Stage</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {proposals.map((prop) => (
                    <tr key={prop.id} className="hover:bg-gray-50 transition-colors">
                      <td className="py-3.5 px-4 font-medium text-gray-900">
                        <div>{prop.title}</div>
                        <span className="text-xs text-gray-400">{prop.id.substring(0, 8)} • {prop.type}</span>
                      </td>
                      <td className="py-3.5 px-4 text-gray-600">{prop.domain}</td>
                      <td className="py-3.5 px-4 text-gray-600">{new Date(prop.created_at).toLocaleDateString()}</td>
                      <td className="py-3.5 px-4 text-gray-700 font-medium">{prop.current_stage}</td>
                      <td className="py-3.5 px-4">{getStatusBadge(prop.status)}</td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => setSelectedProposal(prop)}
                          className="text-blue-600 hover:text-blue-800 p-1 font-medium inline-flex items-center gap-1 text-xs"
                        >
                          <Eye className="w-3.5 h-3.5" /> View
                        </button>
                      </td>
                    </tr>
                  ))}
                  {proposals.length === 0 && (
                    <tr>
                      <td colSpan="6" className="py-8 text-center text-gray-400 text-sm">
                        No proposals submitted yet. Click "+ Submit New Proposal" to create one.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'submit' && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <div className="border-b border-gray-200 bg-gray-50 p-6">
            <h2 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-600" />
              Research Proposal Submission
            </h2>
            <p className="text-sm text-gray-600 mt-1">Submit your research proposal to PostgreSQL database.</p>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Submission Type</label>
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => setSubmissionType('individual')}
                  className={`flex-1 py-2.5 px-4 rounded-md border text-sm font-medium transition-colors ${
                    submissionType === 'individual' ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-300 text-gray-600'
                  }`}
                >
                  Individual Submission
                </button>
                <button
                  type="button"
                  onClick={() => setSubmissionType('group')}
                  className={`flex-1 py-2.5 px-4 rounded-md border text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
                    submissionType === 'group' ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-300 text-gray-600'
                  }`}
                >
                  <Users className="w-4 h-4" /> Group Submission
                </button>
              </div>
            </div>

            {submissionType === 'group' && (
              <div className="p-4 bg-gray-50 rounded-md border border-gray-200 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-gray-800">Additional Group Members</h3>
                  <button type="button" onClick={addGroupMember} className="text-xs text-blue-600 font-medium flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5" /> Add Member
                  </button>
                </div>
                {groupMembers.map((member, index) => (
                  <div key={index} className="flex gap-3 items-center">
                    <input type="text" placeholder="Full Name" value={member.name} onChange={(e) => handleMemberChange(index, 'name', e.target.value)} required className="flex-1 px-3 py-1.5 border rounded text-sm outline-none" />
                    <input type="text" placeholder="Student ID" value={member.studentId} onChange={(e) => handleMemberChange(index, 'studentId', e.target.value)} required className="w-36 px-3 py-1.5 border rounded text-sm outline-none" />
                    <input type="email" placeholder="Email" value={member.email} onChange={(e) => handleMemberChange(index, 'email', e.target.value)} required className="flex-1 px-3 py-1.5 border rounded text-sm outline-none" />
                    {groupMembers.length > 1 && (
                      <button type="button" onClick={() => removeGroupMember(index)} className="text-red-500 p-1"><Trash2 className="w-4 h-4" /></button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Research Title</label>
                <input type="text" name="title" value={formData.title} onChange={handleChange} required className="w-full px-4 py-2 border border-gray-300 rounded-md outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Research Domain</label>
                <select name="domain" value={formData.domain} onChange={handleChange} required className="w-full px-4 py-2 border border-gray-300 rounded-md outline-none bg-white">
                  <option value="">Select Domain...</option>
                  <option value="Artificial Intelligence">Artificial Intelligence & ML</option>
                  <option value="Embedded Systems">Embedded Systems & IoT</option>
                  <option value="Computer Networks">Computer Networks & 5G</option>
                  <option value="Software Engineering">Software Engineering</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Abstract</label>
              <textarea name="abstract" value={formData.abstract} onChange={handleChange} required rows="3" className="w-full px-4 py-2 border border-gray-300 rounded-md outline-none" />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Proposed Methodology</label>
              <textarea name="methodology" value={formData.methodology} onChange={handleChange} required rows="3" className="w-full px-4 py-2 border border-gray-300 rounded-md outline-none" />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Expected Outcomes</label>
              <textarea name="expected_outcomes" value={formData.expected_outcomes} onChange={handleChange} required rows="2" className="w-full px-4 py-2 border border-gray-300 rounded-md outline-none" />
            </div>

            <div className="pt-4 border-t border-gray-100 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="flex items-center gap-2 bg-blue-600 text-white px-6 py-2.5 rounded-md hover:bg-blue-700 font-medium disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                {submitting ? 'Submitting to Database...' : 'Submit Proposal'}
              </button>
            </div>
          </form>
        </div>
      )}

      {selectedProposal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-2xl w-full p-6 space-y-4 shadow-xl">
            <div className="flex justify-between items-start border-b pb-3">
              <div>
                <h3 className="text-lg font-bold text-gray-900">{selectedProposal.title}</h3>
                <span className="text-xs text-gray-500">ID: {selectedProposal.id}</span>
              </div>
              <button onClick={() => setSelectedProposal(null)} className="text-gray-400 hover:text-gray-600 font-bold text-lg">✕</button>
            </div>

            <div className="space-y-3 text-sm">
              <div>
                <span className="font-semibold text-gray-700">Domain: </span>
                <span className="text-gray-600">{selectedProposal.domain}</span>
              </div>
              <div>
                <span className="font-semibold text-gray-700">Current Processing Stage: </span>
                <span className="text-blue-700 font-medium">{selectedProposal.current_stage}</span>
              </div>
              <div>
                <span className="font-semibold text-gray-700">Abstract: </span>
                <p className="text-gray-600 bg-gray-50 p-3 rounded mt-1 border border-gray-100">{selectedProposal.abstract}</p>
              </div>
              <div>
                <span className="font-semibold text-gray-700">Methodology: </span>
                <p className="text-gray-600 bg-gray-50 p-3 rounded mt-1 border border-gray-100">{selectedProposal.methodology}</p>
              </div>
            </div>

            <div className="pt-4 border-t flex justify-end">
              <button onClick={() => setSelectedProposal(null)} className="px-4 py-2 bg-gray-200 text-gray-800 rounded text-sm hover:bg-gray-300">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}