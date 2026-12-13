import React, { useEffect, useState, useCallback } from 'react';
import {
  Users,
  UserPlus,
  CheckCircle2,
  ShieldOff,
  PhoneCall,
  AlertTriangle,
  Droplets,
  Pill,
  Utensils,
  GlassWater,
  Loader2
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';

export default function CaretakerDashboard() {
  const { user } = useAuth();
  const isCaretaker = user?.role === 'caretaker';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Patient view state
  const [connections, setConnections] = useState([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [relationship, setRelationship] = useState('Family Caretaker');
  const [inviting, setInviting] = useState(false);

  // Caretaker view state
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [patients, setPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState(null);
  const [patientDetail, setPatientDetail] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const connRes = await api.get('/caretaker/connections');
      setConnections(connRes.data.connections || []);

      if (isCaretaker) {
        const patRes = await api.get('/caretaker/patients');
        const patList = patRes.data.patients || [];
        setPatients(patList);
        if (patList.length > 0 && !selectedPatientId) {
          setSelectedPatientId(patList[0].patient._id);
        }
      }
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load caretaker connections.');
    } finally {
      setLoading(false);
    }
  }, [isCaretaker, selectedPatientId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!isCaretaker || !selectedPatientId) {
      setPatientDetail(null);
      return;
    }
    (async () => {
      try {
        const { data } = await api.get(`/caretaker/patients/${selectedPatientId}`);
        setPatientDetail(data);
      } catch (err) {
        setError(err.response?.data?.error || 'Unable to load patient details.');
      }
    })();
  }, [isCaretaker, selectedPatientId]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  // Patient actions
  const handleCreateInvite = async (e) => {
    e.preventDefault();
    setInviting(true);
    setError('');
    try {
      const { data } = await api.post('/caretaker/invite', {
        caretakerEmail: inviteEmail,
        relationship
      });
      setInviteEmail('');
      showToast(`Invitation created! Share code ${data.connection.inviteCode} with your caretaker.`);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create invite.');
    } finally {
      setInviting(false);
    }
  };

  const handleApprove = async (id) => {
    try {
      await api.post(`/caretaker/approve/${id}`, {});
      showToast('Caretaker access approved.');
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not approve access.');
    }
  };

  const handleRevoke = async (id) => {
    if (!window.confirm('Revoke this caretaker’s access? They will immediately lose access to your health data.')) {
      return;
    }
    try {
      await api.post(`/caretaker/revoke/${id}`);
      showToast('Caretaker access revoked.');
      await loadData();
    } catch (err) {
      setError('Could not revoke access.');
    }
  };

  const handleTogglePermission = async (conn, permKey) => {
    try {
      await api.put(`/caretaker/permissions/${conn._id}`, {
        permissions: { [permKey]: !conn.permissions[permKey] }
      });
      await loadData();
    } catch {
      setError('Could not update permission.');
    }
  };

  // Caretaker action
  const handleAcceptInviteCode = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const { data } = await api.post('/caretaker/accept-invite', { inviteCode: inviteCodeInput });
      setInviteCodeInput('');
      showToast(data.message);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid invite code.');
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }

  // PATIENT VIEW: Manage invitations, approvals, permissions & revocation
  if (!isCaretaker) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Caretaker Access &amp; Consent</h1>
          <p className="text-xs text-slate-500">
            Invite a family member or caregiver using a secure code. You must explicitly approve access and can revoke it anytime.
          </p>
        </div>

        {toast && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-900">
            {toast}
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleCreateInvite}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <UserPlus className="h-4 w-4 text-teal-600" />
              Invite a Caretaker
            </h2>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Caretaker Email (Optional)
              </label>
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="caretaker@example.com"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Relationship</label>
              <input
                type="text"
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                placeholder="Spouse / Daughter / Son"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={inviting}
              className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
            >
              {inviting ? 'Creating Invite...' : 'Generate Connection Code'}
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
            <h2 className="text-base font-bold text-slate-900">Caretaker Connections</h2>
            {connections.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">No caretaker invitations created yet.</p>
            ) : (
              <div className="mt-4 space-y-4">
                {connections.map((conn) => (
                  <div key={conn._id} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-lg bg-teal-50 px-2.5 py-1 font-mono text-xs font-bold text-teal-800">
                            {conn.inviteCode}
                          </span>
                          <StatusBadge status={conn.status} />
                        </div>
                        <p className="mt-1.5 text-sm font-bold text-slate-900">
                          {conn.caretakerId?.fullName || conn.caretakerEmail || 'Waiting for caretaker to enter code'}
                        </p>
                        <p className="text-xs text-slate-500">{conn.relationship}</p>
                      </div>

                      <div className="flex gap-2">
                        {conn.status === 'pending_patient_approval' && (
                          <button
                            type="button"
                            onClick={() => handleApprove(conn._id)}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve Access
                          </button>
                        )}
                        {conn.status !== 'revoked' && (
                          <button
                            type="button"
                            onClick={() => handleRevoke(conn._id)}
                            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                          >
                            <ShieldOff className="h-3.5 w-3.5" /> Revoke
                          </button>
                        )}
                      </div>
                    </div>

                    {conn.status !== 'revoked' && (
                      <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                        {[
                          ['viewGlucose', 'Glucose'],
                          ['viewMedications', 'Medicines'],
                          ['viewDiet', 'Diet'],
                          ['viewWater', 'Water'],
                          ['viewReports', 'Reports'],
                          ['receiveAlerts', 'Alerts']
                        ].map(([key, label]) => (
                          <label
                            key={key}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700"
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(conn.permissions?.[key])}
                              onChange={() => handleTogglePermission(conn, key)}
                              className="accent-teal-600"
                            />
                            {label}
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // CARETAKER VIEW: Accept invite code + monitor connected patients
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Caretaker Monitoring Dashboard</h1>
          <p className="text-xs text-slate-500">
            Read-only monitoring of approved patients&apos; glucose readings, medication adherence, and daily health alerts.
          </p>
        </div>

        <form onSubmit={handleAcceptInviteCode} className="flex gap-2">
          <input
            type="text"
            required
            value={inviteCodeInput}
            onChange={(e) => setInviteCodeInput(e.target.value)}
            placeholder="Enter Invite Code (e.g. DC-DEMO01)"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium uppercase"
          />
          <button
            type="submit"
            className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
          >
            Connect Patient
          </button>
        </form>
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-900">
          {toast}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* Pending connection statuses */}
      {connections.some((c) => c.status !== 'active') && (
        <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4">
          <p className="text-xs font-bold text-indigo-900">Connection Requests</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {connections
              .filter((c) => c.status !== 'active')
              .map((c) => (
                <div key={c._id} className="flex items-center gap-2 rounded-xl bg-white px-3 py-1.5 text-xs">
                  <span className="font-semibold">{c.patientId?.fullName || c.inviteCode}</span>
                  <StatusBadge status={c.status} />
                </div>
              ))}
          </div>
        </div>
      )}

      {patients.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Users className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-3 text-sm font-semibold text-slate-700">No active connected patients yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Ask the patient to generate an invitation code in DiaCare and approve your access once you enter it above.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-4">
          {/* Patient Selector */}
          <div className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Connected Patients</h2>
            {patients.map((item) => {
              const selected = item.patient._id === selectedPatientId;
              return (
                <button
                  key={item.connectionId}
                  type="button"
                  onClick={() => setSelectedPatientId(item.patient._id)}
                  className={`w-full rounded-2xl border p-4 text-left transition ${
                    selected
                      ? 'border-teal-500 bg-teal-50/70 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-teal-300'
                  }`}
                >
                  <p className="text-sm font-bold text-slate-900">{item.patient.fullName}</p>
                  <p className="text-[11px] text-slate-500">
                    {item.patient.diabetesType} • {item.relationship}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="font-semibold text-teal-800">
                      {item.summary.latestGlucose
                        ? `${item.summary.latestGlucose.glucoseValue} mg/dL`
                        : 'No reading'}
                    </span>
                    {item.summary.missedToday > 0 && (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                        {item.summary.missedToday} missed med
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Patient Detail View */}
          {patientDetail && (
            <div className="space-y-6 lg:col-span-3">
              {/* Patient Header + Direct Call Emergency Action */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{patientDetail.patient.fullName}</h2>
                  <p className="text-xs text-slate-500">
                    {patientDetail.profile?.diabetesType || 'Diabetes'} • Phone: {patientDetail.patient.mobileNumber}
                  </p>
                  {patientDetail.patient.emergencyContact?.phone && (
                    <p className="mt-1 text-xs text-slate-600">
                      Emergency Contact: {patientDetail.patient.emergencyContact.name} (
                      {patientDetail.patient.emergencyContact.relationship}) —{' '}
                      {patientDetail.patient.emergencyContact.phone}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <a
                    href={`tel:${patientDetail.patient.mobileNumber}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                  >
                    <PhoneCall className="h-3.5 w-3.5" /> Call Patient
                  </a>
                  {patientDetail.patient.emergencyContact?.phone && (
                    <a
                      href={`tel:${patientDetail.patient.emergencyContact.phone}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      title="Places a direct phone call using your device dialer; DiaCare does not contact emergency services automatically."
                    >
                      <PhoneCall className="h-3.5 w-3.5" /> Call Emergency Contact
                    </a>
                  )}
                </div>
              </div>

              {/* 4 Summary Cards */}
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <Droplets className="h-4 w-4 text-teal-600" /> Latest Glucose
                  </p>
                  {patientDetail.glucose.permitted ? (
                    patientDetail.glucose.latest ? (
                      <>
                        <p className="mt-2 text-2xl font-extrabold text-slate-900">
                          {patientDetail.glucose.latest.glucoseValue} mg/dL
                        </p>
                        <div className="mt-1">
                          <StatusBadge status={patientDetail.glucose.latest.rangeStatus} />
                        </div>
                      </>
                    ) : (
                      <p className="mt-2 text-xs text-slate-500">No readings recorded</p>
                    )
                  ) : (
                    <p className="mt-2 text-xs text-slate-400">Permission disabled</p>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <Pill className="h-4 w-4 text-teal-600" /> Medications Today
                  </p>
                  {patientDetail.medications.permitted ? (
                    <>
                      <p className="mt-2 text-2xl font-extrabold text-slate-900">
                        {patientDetail.medications.schedule.filter((m) => m.status === 'taken').length} /{' '}
                        {patientDetail.medications.schedule.length}
                      </p>
                      <p className="mt-1 text-xs text-rose-600">
                        {patientDetail.medications.missedAlerts.length} missed/skipped
                      </p>
                    </>
                  ) : (
                    <p className="mt-2 text-xs text-slate-400">Permission disabled</p>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <Utensils className="h-4 w-4 text-emerald-600" /> Meals Completed
                  </p>
                  {patientDetail.diet.permitted ? (
                    <p className="mt-2 text-2xl font-extrabold text-slate-900">
                      {patientDetail.diet.completedMeals.length}
                    </p>
                  ) : (
                    <p className="mt-2 text-xs text-slate-400">Permission disabled</p>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <GlassWater className="h-4 w-4 text-teal-600" /> Water Intake
                  </p>
                  {patientDetail.water.permitted ? (
                    <p className="mt-2 text-2xl font-extrabold text-slate-900">
                      {(patientDetail.water.consumedMl / 1000).toFixed(2)} L
                    </p>
                  ) : (
                    <p className="mt-2 text-xs text-slate-400">Permission disabled</p>
                  )}
                </div>
              </div>

              {/* Alerts & Medication Schedule */}
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    Recent Caretaker Alerts
                  </h3>
                  {patientDetail.alerts.length === 0 ? (
                    <p className="mt-3 text-xs text-slate-500">No alerts for this patient.</p>
                  ) : (
                    <div className="mt-3 space-y-2.5">
                      {patientDetail.alerts.map((a) => (
                        <div key={a._id} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                          <p className="text-xs font-bold text-slate-900">{a.title}</p>
                          <p className="mt-0.5 text-xs text-slate-600">{a.message}</p>
                          <p className="mt-1 text-[10px] text-slate-400">
                            {new Date(a.createdAt).toLocaleString()}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-900">Today&apos;s Medication Schedule (Read-Only)</h3>
                  {!patientDetail.medications.permitted ? (
                    <p className="mt-3 text-xs text-slate-400">Medication viewing is disabled by patient.</p>
                  ) : patientDetail.medications.schedule.length === 0 ? (
                    <p className="mt-3 text-xs text-slate-500">No active doses scheduled today.</p>
                  ) : (
                    <div className="mt-3 divide-y divide-slate-100">
                      {patientDetail.medications.schedule.map((m, i) => (
                        <div key={i} className="flex items-center justify-between py-2.5 text-xs">
                          <div>
                            <p className="font-bold text-slate-900">
                              {m.scheduledTime} — {m.medicineName}
                            </p>
                            <p className="text-slate-500">{m.dosage}</p>
                          </div>
                          <StatusBadge status={m.status} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
