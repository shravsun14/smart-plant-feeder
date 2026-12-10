import React, { useState, useEffect, useRef } from 'react';
import { Power, RotateCcw, Droplets, Camera, Sun, Settings, Activity, Clock, Bell, Video, X } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import TopNav from './components/TopNav';
import ParticlesBackground from './components/ParticlesBackground';

const TiltCard = ({ children, className = '' }) => {
  const cardRef = useRef(null);
  const [transform, setTransform] = useState('perspective(1000px) rotateX(0deg) rotateY(0deg)');

  const handleMouseMove = (e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const rotateX = (((e.clientY - rect.top) / rect.height) - 0.5) * -12;
    const rotateY = (((e.clientX - rect.left) / rect.width) - 0.5) * 12;
    setTransform(`perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.02,1.02,1.02)`);
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setTransform('perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)')}
      style={{ transform, transition: 'transform 0.1s ease-out' }}
      className={className}
    >
      {children}
    </div>
  );
};

function App() {
  const [data, setData] = useState({
    moisture: 0,
    status: 'Loading...',
    last_checked: 'Never',
    last_watered: 'Never',
    light_status: 'Unknown',
    auto_enabled: false,
    brightness: 0,
    last_photo: 'Unknown',
    time: Date.now()
  });

  const [offlineSince, setOfflineSince] = useState(null);
  const [viewOffline, setViewOffline] = useState(false);
  const [showOfflineModal, setShowOfflineModal] = useState(false);

  const [toast, setToast] = useState({ show: false, msg: '', color: '' });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmModal, setConfirmModal] = useState({ show: false, action: null });
  
  const [history, setHistory] = useState([]);
  const [events, setEvents] = useState([]);
  const [timelapse, setTimelapse] = useState([]);
  const [showEvents, setShowEvents] = useState(false);
  const [showTimelapse, setShowTimelapse] = useState(false);
  const [settings, setSettings] = useState({ light_start: '08:00', light_end: '20:00', gradual_start: 'false' });

  const formatDate = (dateStr) => {
    try {
      if (typeof dateStr !== 'string') return String(dateStr || 'Unknown');
      if (!dateStr || dateStr === 'Never' || dateStr === 'Unknown') return dateStr;
      let formatted = dateStr.replace(/-/g, '/');
      if (formatted.match(/\d{2}:\d{2}:\d{2}$/)) {
        formatted = formatted.substring(0, formatted.lastIndexOf(':'));
      }
      return formatted;
    } catch (e) {
      return 'Unknown';
    }
  };

  const fetchData = async () => {
    try {
      const res = await fetch('/api/status');
      const json = await res.json();
      
      if (!res.ok || json.error || json.is_offline) {
        setOfflineSince(prev => prev || Date.now());
        if (json.is_offline) setData(json);
      } else {
        setOfflineSince(null);
        setViewOffline(false);
        setShowOfflineModal(false);
        setData(json);
      }
    } catch (err) {
      setOfflineSince(prev => prev || Date.now());
    }
  };

  const fetchBackendData = async () => {
    try {
      const [histRes, evtRes, setRes, tlRes] = await Promise.all([
        fetch('/api/backend/history'),
        fetch('/api/backend/events'),
        fetch('/api/backend/settings'),
        fetch('/api/backend/timelapse')
      ]);
      if (histRes.ok) setHistory(await histRes.json());
      if (evtRes.ok) setEvents(await evtRes.json());
      if (setRes.ok) setSettings(await setRes.json());
      if (tlRes.ok) setTimelapse(await tlRes.json());
    } catch (e) {}
  };

  useEffect(() => {
    fetchData();
    fetchBackendData();
    const interval = setInterval(fetchData, 5000);
    const backendInterval = setInterval(fetchBackendData, 60000); // 1 min
    return () => { clearInterval(interval); clearInterval(backendInterval); };
  }, []);

  useEffect(() => {
    let timer;
    if (offlineSince && !viewOffline) {
      const elapsed = Date.now() - offlineSince;
      const delay = Math.max(0, 15000 - elapsed);
      timer = setTimeout(() => setShowOfflineModal(true), delay);
    } else {
      setShowOfflineModal(false);
    }
    return () => clearTimeout(timer);
  }, [offlineSince, viewOffline]);

  const sendCommand = async (command, additionalData = {}) => {
    if (offlineSince) return showToast('Cannot send commands while offline', 'rgba(220,38,38,0.9)');
    
    const formData = new FormData();
    formData.append(command, '1');
    for (const [key, val] of Object.entries(additionalData)) {
      formData.append(key, val);
    }

    try {
      const res = await fetch('/api/', { method: 'POST', body: formData });
      if (!res.ok) throw new Error('Failed');
      fetchData();
      fetchBackendData();
    } catch (err) {
      showToast('Error sending command (Offline)', 'rgba(220,38,38,0.9)');
    }
  };

  const saveSettings = async (newSettings) => {
    try {
      for (const [key, value] of Object.entries(newSettings)) {
        await fetch('/api/backend/settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key, value })
        });
      }
      setSettings(newSettings);
      showToast('Settings Saved', 'rgba(16,185,129,0.9)');
    } catch (err) {
      showToast('Failed to save settings', 'rgba(220,38,38,0.9)');
    }
  };

  const showToast = (msg, color) => {
    setToast({ show: true, msg, color });
    setTimeout(() => setToast({ show: false, msg: '', color: '' }), 4000);
  };

  const executeSystemAction = async () => {
    if (offlineSince) return;
    const action = confirmModal.action;
    setConfirmModal({ show: false, action: null });
    setSettingsOpen(false);

    try {
      const res = await fetch(`/api/${action}`, { method: 'POST' });
      const json = await res.json();
      if (json.status === 'shutting_down_pi3_and_backend' || json.status === 'shutting_down') {
        showToast('Shutdown command sent. The SmartPlant Feeder is powering off...', 'linear-gradient(135deg,#991b1b,#7f1d1d)');
      } else {
        showToast('Restart command sent. Page will reload when the SmartPlant Feeder is back...', 'linear-gradient(135deg,#92400e,#78350f)');
        const poll = setInterval(async () => {
          try {
            await fetch('/api/status');
            clearInterval(poll);
            window.location.reload();
          } catch (e) {}
        }, 3000);
      }
    } catch (err) {
      showToast('Could not reach the SmartPlant Feeder.', 'rgba(220,38,38,0.9)');
    }
  };

  const chartData = history.map(h => ({
    time: new Date(h.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    moisture: h.moisture
  }));

  const currentPhotoUrl = (offlineSince && timelapse.length > 0) 
    ? timelapse[timelapse.length - 1].url 
    : `/static/latest.jpg?t=${data.time}`;

  return (
    <div className="min-h-screen text-white font-sans antialiased flex flex-col items-center pt-32 pb-12 relative overflow-hidden">
      <ParticlesBackground />
      <TopNav />
      
      {/* Floating Action Buttons */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3">
        <button onClick={() => setShowEvents(true)} className="bg-white/5 backdrop-blur-md border border-white/10 rounded-full w-12 h-12 flex items-center justify-center hover:bg-brand-blurple/50 transition-all shadow-lg text-brand-light">
          <Bell className="w-5 h-5" />
        </button>
        <button onClick={() => setSettingsOpen(true)} className="bg-white/5 backdrop-blur-md border border-white/10 rounded-full w-12 h-12 flex items-center justify-center hover:bg-brand-blurple/50 hover:rotate-90 transition-all shadow-lg text-brand-light">
          <Settings className="w-5 h-5" />
        </button>
      </div>

      {/* Settings Modal */}
      {settingsOpen && (
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center" onClick={(e) => e.target === e.currentTarget && setSettingsOpen(false)}>
          <div className="bg-slate-900/90 border border-white/10 rounded-3xl p-8 w-[24rem] shadow-[0_0_50px_rgba(147,51,234,0.3)] transform transition-all max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6 border-b border-white/10 pb-4">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <Settings className="w-5 h-5 text-purple-400" /> Configuration
              </h3>
              <button onClick={() => setSettingsOpen(false)} className="text-gray-400 hover:text-white"><X className="w-5 h-5"/></button>
            </div>
            
            <div className="mb-6 space-y-4">
              <h4 className="text-sm font-semibold text-purple-300">Light Automation Schedule</h4>
              <div className="flex justify-between items-center gap-4">
                <div className="flex-1">
                  <label className="text-xs text-gray-400 mb-1 block">Start Time</label>
                  <input type="time" value={settings.light_start} onChange={e => setSettings({...settings, light_start: e.target.value})} className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-brand-blurple"/>
                </div>
                <div className="flex-1">
                  <label className="text-xs text-gray-400 mb-1 block">End Time</label>
                  <input type="time" value={settings.light_end} onChange={e => setSettings({...settings, light_end: e.target.value})} className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-brand-blurple"/>
                </div>
              </div>
              <div className="flex items-center justify-between bg-black/30 p-3 rounded-lg border border-white/5">
                <div>
                  <p className="text-sm font-medium">Gradual Start/Stop</p>
                  <p className="text-xs text-gray-400">Dim 10% every 5 mins</p>
                </div>
                <button 
                  onClick={() => setSettings({...settings, gradual_start: settings.gradual_start === 'true' ? 'false' : 'true'})}
                  className={`w-12 h-6 rounded-full transition-colors relative ${settings.gradual_start === 'true' ? 'bg-brand-blurple' : 'bg-gray-600'}`}
                >
                  <div className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-transform ${settings.gradual_start === 'true' ? 'translate-x-7' : 'translate-x-1'}`} />
                </button>
              </div>
              <button onClick={() => saveSettings(settings)} className="w-full py-2 bg-brand-blurple hover:bg-brand-blurple/80 rounded-xl font-bold text-sm transition-all shadow-lg">
                Save Schedule
              </button>
            </div>

            <h4 className="text-sm font-semibold text-red-400 mb-3 border-t border-white/10 pt-4">Hardware Controls</h4>
            <button onClick={() => setConfirmModal({ show: true, action: 'shutdown' })} className="w-full py-3 rounded-xl font-bold mb-3 bg-gradient-to-r from-red-600 to-red-800 hover:opacity-90 flex items-center justify-center gap-2 shadow-lg text-sm" disabled={!!offlineSince}>
              <Power className="w-4 h-4" /> Shut Down Feeder
            </button>
            <button onClick={() => setConfirmModal({ show: true, action: 'restart' })} className="w-full py-3 rounded-xl font-bold mb-3 bg-gradient-to-r from-amber-600 to-amber-800 hover:opacity-90 flex items-center justify-center gap-2 shadow-lg text-sm" disabled={!!offlineSince}>
              <RotateCcw className="w-4 h-4" /> Restart Feeder
            </button>
          </div>
        </div>
      )}

      {/* Events Modal */}
      {showEvents && (
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center" onClick={(e) => e.target === e.currentTarget && setShowEvents(false)}>
          <div className="bg-slate-900/90 border border-white/10 rounded-3xl p-6 w-[24rem] h-[32rem] flex flex-col shadow-[0_0_50px_rgba(147,51,234,0.3)]">
            <div className="flex justify-between items-center mb-4 border-b border-white/10 pb-3">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <Bell className="w-5 h-5 text-brand-accent" /> Notifications
              </h3>
              <button onClick={() => setShowEvents(false)} className="text-gray-400 hover:text-white"><X className="w-5 h-5"/></button>
            </div>
            <div className="flex-1 overflow-y-auto pr-2 space-y-3 custom-scrollbar">
              {events.length === 0 ? <p className="text-gray-400 text-center mt-10">No recent events</p> : 
                events.map(e => (
                  <div key={e.id} className="bg-black/40 border border-white/5 rounded-xl p-3 flex flex-col">
                    <span className="text-xs text-gray-500 font-mono mb-1">{new Date(e.timestamp).toLocaleString()}</span>
                    <div className="flex items-start gap-2">
                      {e.event_type === 'water' && <Droplets className="w-4 h-4 text-blue-400 mt-0.5 flex-shrink-0" />}
                      {e.event_type === 'light' && <Sun className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />}
                      {e.event_type === 'system' && <Settings className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" />}
                      <span className="text-sm text-gray-200">{e.description}</span>
                    </div>
                  </div>
                ))
              }
            </div>
          </div>
        </div>
      )}

      {/* Timelapse Modal */}
      {showTimelapse && (
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center" onClick={(e) => e.target === e.currentTarget && setShowTimelapse(false)}>
          <div className="bg-slate-950/95 border border-white/10 rounded-3xl p-6 w-[90vw] max-w-4xl shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <Video className="w-5 h-5 text-brand-accent" /> 7-Day Time-Lapse
              </h3>
              <button onClick={() => setShowTimelapse(false)} className="text-gray-400 hover:text-white"><X className="w-5 h-5"/></button>
            </div>
            {timelapse.length < 2 ? (
              <div className="h-64 flex items-center justify-center text-gray-500 bg-black/50 rounded-2xl">
                Not enough photos yet for a time-lapse. Check back later!
              </div>
            ) : (
              <div className="relative pt-[56.25%] bg-black rounded-2xl overflow-hidden border border-white/10">
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="flex overflow-x-auto snap-x snap-mandatory w-full h-full custom-scrollbar">
                    {timelapse.map(t => (
                      <div key={t.timestamp} className="min-w-full h-full snap-center relative">
                        <img src={t.url} className="w-full h-full object-contain" alt="Timelapse frame" />
                        <span className="absolute bottom-4 left-4 bg-black/70 px-3 py-1 rounded-lg text-xs font-mono">{new Date(t.timestamp).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
            <p className="text-xs text-center text-gray-500 mt-4">Scroll horizontally to view history.</p>
          </div>
        </div>
      )}

      {/* Confirm Modal */}
      {confirmModal.show && (
        <div className="fixed inset-0 z-[200] bg-black/70 backdrop-blur-md flex items-center justify-center" onClick={(e) => e.target === e.currentTarget && setConfirmModal({ show: false, action: null })}>
          <div className="bg-slate-950/95 border border-white/10 rounded-3xl p-8 w-80 text-center shadow-[0_0_60px_rgba(147,51,234,0.4)]">
            <div className="text-4xl mb-4 text-center w-full flex justify-center">
              {confirmModal.action === 'shutdown' ? <Power className="w-12 h-12 text-red-500" /> : <RotateCcw className="w-12 h-12 text-amber-500" />}
            </div>
            <h3 className="text-xl font-bold text-white mb-2">Are you sure?</h3>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setConfirmModal({ show: false, action: null })} className="flex-1 py-3 rounded-xl font-bold border border-white/10 text-purple-200 hover:bg-white/5">Cancel</button>
              <button onClick={executeSystemAction} className={`flex-1 py-3 rounded-xl font-bold ${confirmModal.action === 'shutdown' ? 'bg-red-600' : 'bg-amber-600'}`}>Confirm</button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      <div 
        className={`fixed bottom-8 left-1/2 -translate-x-1/2 z-[300] px-6 py-3 rounded-xl font-semibold text-sm text-white shadow-xl border border-white/10 transition-all duration-300 ${toast.show ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'}`}
        style={{ background: toast.color || 'rgba(30,15,50,0.95)' }}
      >
        {toast.msg}
      </div>

      {/* Offline Fullscreen Modal */}
      {showOfflineModal && !viewOffline && (
        <div className="fixed inset-0 z-[400] bg-slate-950/95 backdrop-blur-2xl flex flex-col items-center justify-center animate-fade-in">
          <Activity className="w-24 h-24 text-red-500 mb-8 animate-pulse" />
          <h1 className="text-6xl font-extrabold text-white mb-6 tracking-tight">System Offline</h1>
          <p className="text-2xl text-gray-400 max-w-lg text-center mb-10 leading-relaxed">
            Cannot reach the SmartPlant Feeder. It may be powered off or disconnected.
          </p>
          <button 
            onClick={() => setViewOffline(true)} 
            className="px-8 py-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl font-bold transition-all text-lg shadow-2xl hover:shadow-[0_0_30px_rgba(255,255,255,0.1)]"
          >
            View Last Known Status
          </button>
        </div>
      )}

      <div className="w-full max-w-7xl relative z-10 mx-auto flex flex-col items-center px-4 md:px-8 mt-12 animate-fade-in-up">
        
        {viewOffline && (
          <div className="w-full bg-amber-900/40 border border-amber-500/50 text-amber-200 p-4 rounded-2xl mb-8 flex flex-col sm:flex-row justify-between items-center shadow-lg relative z-50">
            <span className="text-sm font-medium">⚠️ Device is currently offline. Showing last known status. Controls are disabled.</span>
            <button onClick={() => setViewOffline(false)} className="text-sm underline hover:text-white mt-2 sm:mt-0 font-bold">Show Alert Screen</button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full">
          
          {/* Main Camera View (Span 8) */}
          <div className="lg:col-span-8 flex flex-col gap-6 order-2">
            <TiltCard className={`bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-3xl p-6 h-full flex flex-col group transition-all hover:border-brand-blurple/30 hover:bg-white/10 ${offlineSince ? 'opacity-80' : ''}`}>
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-2xl font-bold text-white flex items-center gap-3">
                  <Camera className="w-6 h-6 text-brand-accent" /> Live View
                </h2>
                <div className="flex gap-2">
                  <button onClick={() => setShowTimelapse(true)} className="px-4 py-2 rounded-xl font-semibold bg-black/40 hover:bg-brand-blurple border border-white/10 text-white transition-all text-sm flex items-center gap-2">
                    <Video className="w-4 h-4" /> Time-Lapse
                  </button>
                  <button onClick={() => sendCommand('take_photo')} className="px-4 py-2 rounded-xl font-semibold bg-brand-accent hover:opacity-90 text-brand-dark transition-all text-sm flex items-center gap-2 shadow-[0_0_15px_rgba(102,252,241,0.3)] disabled:opacity-50" disabled={!!offlineSince}>
                    <Camera className="w-4 h-4" /> Capture
                  </button>
                </div>
              </div>
              <div className="w-full relative pt-[56.25%] bg-black/60 rounded-2xl overflow-hidden border border-white/5 flex-grow">
                <div className="absolute inset-0 flex items-center justify-center">
                  <img src={currentPhotoUrl} alt="Plant View" className="w-full h-full object-contain" onError={(e) => e.target.src='data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="rgba(255,255,255,0.5)">No Image</text></svg>'} />
                </div>
              </div>
              <div className="mt-4 flex justify-between items-center text-sm text-gray-400">
                <span className="flex items-center gap-2"><Clock className="w-4 h-4" /> Last Photo</span>
                <span className="bg-black/30 px-3 py-1 rounded-lg text-white font-mono">{formatDate(data.last_photo)}</span>
              </div>
            </TiltCard>

            {/* Moisture Graph */}
            <div className="bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-3xl p-6 group transition-all hover:border-brand-blurple/30">
              <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-3">
                <Activity className="w-5 h-5 text-blue-400" /> Moisture History (30 Days)
              </h2>
              <div className="h-64 w-full">
                {chartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorMoisture" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#60A5FA" stopOpacity={0.8}/>
                          <stop offset="95%" stopColor="#60A5FA" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="time" stroke="#6b7280" fontSize={12} tickLine={false} axisLine={false} />
                      <YAxis stroke="#6b7280" fontSize={12} tickLine={false} axisLine={false} domain={[0, 100]} />
                      <Tooltip contentStyle={{ backgroundColor: '#1e1b4b', border: 'none', borderRadius: '12px', color: '#fff' }} />
                      <Area type="monotone" dataKey="moisture" stroke="#3B82F6" strokeWidth={3} fillOpacity={1} fill="url(#colorMoisture)" />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-500">Not enough data yet.</div>
                )}
              </div>
            </div>
          </div>

          {/* Side Panel (Span 4) */}
          <div className="lg:col-span-4 flex flex-col gap-6 order-1">
            
            {/* Title / Header */}
            <div className="bg-gradient-to-br from-brand-blurple/20 to-brand-accent/10 border border-brand-blurple/30 rounded-3xl p-8 text-center shadow-lg relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-brand-blurple rounded-full filter blur-3xl opacity-20 translate-x-10 -translate-y-10"></div>
              <h1 className="text-4xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-white to-brand-accent pb-1">
                SmartPlant
              </h1>
              <h1 className="text-4xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-brand-accent to-brand-blurple pb-2">
                Portal
              </h1>
            </div>

            {/* Moisture Card */}
            <TiltCard className={`bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-3xl p-6 relative overflow-hidden group hover:border-blue-500/30 ${offlineSince ? 'opacity-80' : ''}`}>
              <div className="flex justify-between items-start mb-2">
                <h2 className="text-lg font-semibold text-gray-300">Moisture</h2>
                <div className="p-2 bg-blue-500/20 rounded-xl"><Droplets className="w-5 h-5 text-blue-400" /></div>
              </div>
              <div className="flex items-baseline space-x-2 mb-4">
                <span className="text-5xl font-extrabold text-white">{data.moisture}%</span>
                <span className="text-lg text-gray-400">{data.status}</span>
              </div>
              <div className="w-full bg-black/50 rounded-full h-3 mb-5 overflow-hidden">
                  <div className="bg-gradient-to-r from-blue-500 to-brand-blurple h-full transition-all duration-1000 ease-out" style={{ width: `${data.moisture}%` }}></div>
              </div>
              
              <div className="flex justify-between items-center bg-black/20 p-3 rounded-xl mb-4 border border-white/5">
                <span className="text-sm font-medium text-gray-300">Auto-Watering</span>
                <button onClick={() => sendCommand('toggle_auto')} className={`w-12 h-6 rounded-full transition-colors relative ${data.auto_enabled ? 'bg-green-500' : 'bg-gray-600'}`} disabled={!!offlineSince}>
                  <div className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-transform ${data.auto_enabled ? 'translate-x-7' : 'translate-x-1'}`} />
                </button>
              </div>
              
              <button onClick={() => sendCommand('force_water')} className="w-full py-4 rounded-xl font-bold text-white bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed" disabled={!!offlineSince}>
                <Droplets className="w-5 h-5" /> Water Now
              </button>
            </TiltCard>

            {/* Lights Card */}
            <TiltCard className={`bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-3xl p-6 relative overflow-hidden group hover:border-amber-500/30 ${offlineSince ? 'opacity-80' : ''}`}>
              <div className="flex justify-between items-start mb-4">
                <h2 className="text-lg font-semibold text-gray-300">Grow Lights</h2>
                <button onClick={() => sendCommand('toggle_lights')} className={`p-2 rounded-xl transition-all shadow-md ${data.light_status === 'ON' ? 'bg-amber-500 text-black shadow-amber-500/40' : 'bg-black/40 text-gray-400 border border-white/10'}`} disabled={!!offlineSince}>
                  <Sun className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-4">
                <div className="flex justify-between text-sm items-center">
                  <span className="text-gray-400">Intensity</span>
                  <span className="font-bold text-white bg-black/40 px-3 py-1 rounded-lg">{data.brightness}%</span>
                </div>
                <input 
                  type="range" min="0" max="100" 
                  value={data.brightness} 
                  onChange={(e) => sendCommand('update_brightness', { brightness: e.target.value })}
                  className="w-full h-2 bg-black/50 rounded-lg appearance-none cursor-pointer accent-amber-500 disabled:opacity-50"
                  disabled={!!offlineSince}
                />
              </div>
            </TiltCard>
            
            {/* Status Card */}
            <div className="bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-3xl p-6 flex flex-col gap-3 text-sm text-gray-300">
              <div className="flex justify-between items-center">
                <span>Last Watered</span>
                <span className="bg-black/30 px-2.5 py-1 rounded-lg text-white font-mono">{formatDate(data.last_watered)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span>Last Sync</span>
                <span className="bg-black/30 px-2.5 py-1 rounded-lg text-white font-mono">{formatDate(data.last_checked)}</span>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
