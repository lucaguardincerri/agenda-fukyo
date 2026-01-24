import React, { useState, useEffect } from 'react';
import { db, auth } from "../firebase";
import { 
  collection, addDoc, query, onSnapshot, orderBy, 
  doc, updateDoc, deleteDoc 
} from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";

export default function Home() {
  // --- STATO E AUTENTICAZIONE ---
  const [user] = useAuthState(auth);
  const [events, setEvents] = useState([]);
  const [docs, setDocs] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);

  // --- NAVIGAZIONE E FILTRI ---
  const [currentDate, setCurrentDate] = useState(new Date()); 
  const [filterStatus, setFilterStatus] = useState('tutti');

  // --- STATO MODULI ---
  const [newEvent, setNewEvent] = useState({
    title: '', category: 'riunioni', date: '', 
    timeApertura: '', timeGongyo: '', timeFine: '',
    location: '', mapLink: '', notes: '',
    status: 'da_confermare',
    repeatType: 'none', 
    repeatUntil: '',    
    selectedWeekDays: [] 
  });

  const [newDoc, setNewDoc] = useState({ title: '', url: '', description: '' });

  useEffect(() => {
    const qEvents = query(collection(db, "events"), orderBy("date", "asc"));
    const unsubEvents = onSnapshot(qEvents, (snapshot) => {
      setEvents(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    const qDocs = query(collection(db, "documents"));
    const unsubDocs = onSnapshot(qDocs, (snapshot) => {
      setDocs(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    return () => { unsubEvents(); unsubDocs(); };
  }, []);

  // --- LOGICA SALVATAGGIO ---
  const handleSubmitEvent = async (e) => {
    e.preventDefault();
    try {
      const baseEventData = {
          title: newEvent.title, category: newEvent.category,
          timeApertura: newEvent.timeApertura, timeGongyo: newEvent.timeGongyo, timeFine: newEvent.timeFine,
          location: newEvent.location, mapLink: newEvent.mapLink, notes: newEvent.notes,
          status: newEvent.status || 'da_confermare', // Fallback di sicurezza
      };

      if (editingId) {
        await updateDoc(doc(db, "events", editingId), baseEventData);
      } else {
        // Salvataggio primo evento
        await addDoc(collection(db, "events"), { ...baseEventData, date: newEvent.date });

        // Generazione Ripetizioni
        if (newEvent.repeatType !== 'none' && newEvent.repeatUntil) {
          const startDate = new Date(newEvent.date);
          const endDate = new Date(newEvent.repeatUntil);
          let loopDate = new Date(startDate);
          loopDate.setDate(loopDate.getDate() + 1);

          while (loopDate <= endDate) {
            let shouldCreate = false;
            const day = loopDate.getDay();

            if (newEvent.repeatType === 'daily') shouldCreate = true;
            else if (newEvent.repeatType === 'weekly' && day === startDate.getDay()) shouldCreate = true;
            else if (newEvent.repeatType === 'custom' && newEvent.selectedWeekDays.includes(day)) shouldCreate = true;

            if (shouldCreate) {
              await addDoc(collection(db, "events"), { ...baseEventData, date: loopDate.toISOString().split('T')[0] });
            }
            loopDate.setDate(loopDate.getDate() + 1);
          }
        }
      }
      closeModal();
    } catch (err) { alert("Errore: " + err.message); }
  };

  const toggleWeekDay = (dayIndex) => {
    const current = newEvent.selectedWeekDays || [];
    setNewEvent({ ...newEvent, selectedWeekDays: current.includes(dayIndex) ? current.filter(d => d !== dayIndex) : [...current, dayIndex] });
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingId(null);
    setNewEvent({ title: '', category: 'riunioni', date: '', timeApertura: '', timeGongyo: '', timeFine: '', location: '', mapLink: '', notes: '', status: 'da_confermare', repeatType: 'none', repeatUntil: '', selectedWeekDays: [] });
  };

  const changeMonth = (offset) => {
    const newDate = new Date(currentDate.setMonth(currentDate.getMonth() + offset));
    setCurrentDate(new Date(newDate));
  };

  const isPast = (dateString) => {
    const today = new Date(); today.setHours(0,0,0,0);
    return new Date(dateString) < today;
  };

  // --- RENDER COLONNA ---
  const renderColumn = (category, title, colorClass) => {
    const filtered = events.filter(e => {
      const d = new Date(e.date);
      const matchMonth = d.getMonth() === currentDate.getMonth() && d.getFullYear() === currentDate.getFullYear();
      const matchStatus = filterStatus === 'tutti' ? true : e.status === filterStatus;
      return e.category === category && matchMonth && matchStatus;
    });

    return (
      <section className="flex-1 min-w-[300px]">
        <h2 className={`text-xl font-black mb-8 pb-3 border-b-2 text-center uppercase tracking-[0.15em] ${colorClass}`}>{title}</h2>
        <div className="space-y-6">
          {filtered.map(event => {
            const isEventPast = isPast(event.date);
            // PROTEZIONE ERRORE: se status è undefined, usa stringa vuota
            const statusLabel = (event.status || "").replace('_', ' ');

            return (
              <div key={event.id} className={`bg-white p-5 rounded-2xl shadow-sm border border-gray-100 relative group transition-all text-center ${isEventPast ? 'opacity-60 grayscale bg-gray-50' : 'hover:shadow-md'}`}>
                {event.status && !isEventPast && (
                  <div className={`absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2 px-3 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider border shadow-sm z-10
                    ${event.status === 'confermato' ? 'bg-green-100 text-green-700 border-green-200' : 
                      event.status === 'da_confermare' ? 'bg-orange-100 text-orange-700 border-orange-200' : 'bg-red-100 text-red-700 border-red-200'}
                  `}>{statusLabel}</div>
                )}
                {user && (
                  <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity z-20">
                    <button onClick={() => {setNewEvent(event); setEditingId(event.id); setIsModalOpen(true);}} className="p-2 bg-gray-100 rounded-lg">✏️</button>
                    <button onClick={async () => {if(window.confirm("Elimina?")) await deleteDoc(doc(db, "events", event.id))}} className="p-2 bg-gray-100 rounded-lg hover:bg-red-500 hover:text-white">🗑️</button>
                  </div>
                )}
                <h3 className="font-bold text-gray-800 text-lg mb-2 mt-3">{event.title}</h3>
                <div className="flex items-center justify-between bg-gray-50 p-3 rounded-xl mb-4 text-[13px] font-mono border border-gray-100">
                  <div className="flex-1"><span>APERTURA</span><br/>{event.timeApertura || '--:--'}</div>
                  <div className="flex-1 font-bold border-x"><span>GONGYO</span><br/>{event.timeGongyo || '--:--'}</div>
                  <div className="flex-1"><span>FINE</span><br/>{event.timeFine || '--:--'}</div>
                </div>
                <div className="text-sm space-y-2 text-gray-600 px-4">
                  <p className="font-medium text-gray-900">📅 {event.date ? new Date(event.date).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' }) : '---'}</p>
                  {event.location && <a href={event.mapLink} target="_blank" rel="noreferrer" className="text-blue-500 block truncate">📍 {event.location}</a>}
                  {event.notes && <div className="mt-3 text-[11px] text-left bg-yellow-50 p-3 rounded-xl border border-yellow-100 text-gray-700 italic">📝 {event.notes}</div>}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-8 font-sans antialiased text-gray-900">
      <header className="mb-10 mt-8 text-center">
        <h1 className="text-3xl font-black uppercase text-gray-800 mb-6"><span className="text-blue-600">Agenda</span></h1>
        <div className="inline-flex flex-col md:flex-row items-center bg-white p-2 rounded-3xl shadow-lg gap-4">
          <div className="flex items-center gap-4 bg-gray-50 px-6 py-2 rounded-2xl">
            <button onClick={() => changeMonth(-1)}>⬅️</button>
            <h2 className="text-xl font-bold uppercase min-w-[150px]">{currentDate.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })}</h2>
            <button onClick={() => changeMonth(1)}>➡️</button>
          </div>
          <select className="p-3 bg-gray-50 rounded-2xl font-bold text-sm outline-none" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="tutti">👁️ Tutti</option>
            <option value="da_confermare">🟠 In attesa</option>
            <option value="confermato">🟢 Ok</option>
          </select>
        </div>
      </header>

      <div className="flex flex-col md:flex-row gap-10 mb-24">
        {renderColumn('riunioni', 'Riunioni', 'border-red-500 text-red-500')}
        {renderColumn('recitazioni', 'Recitazioni', 'border-yellow-500 text-yellow-500')}
        {renderColumn('org', 'Organizzazione', 'border-blue-500 text-blue-500')}
      </div>

      {user && <button onClick={() => setIsModalOpen(true)} className="fixed bottom-8 right-8 bg-black text-white w-16 h-16 rounded-full shadow-2xl text-4xl flex items-center justify-center z-50">+</button>}

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[60]">
          <form onSubmit={handleSubmitEvent} className="bg-white p-6 rounded-[2.5rem] max-w-lg w-full space-y-4 shadow-2xl overflow-y-auto max-h-[90vh]">
            <h2 className="text-2xl font-black text-center uppercase">Evento</h2>
            <div className="grid grid-cols-2 gap-4">
               <select className="p-3 bg-gray-50 rounded-xl font-bold" value={newEvent.category} onChange={e => setNewEvent({...newEvent, category: e.target.value})}>
                  <option value="riunioni">🔴 Riunione</option><option value="recitazioni">🟡 Recitazione</option><option value="org">🔵 Org</option>
               </select>
               <select className="p-3 bg-gray-50 rounded-xl font-bold" value={newEvent.status} onChange={e => setNewEvent({...newEvent, status: e.target.value})}>
                  <option value="da_confermare">🟠 Attesa</option><option value="confermato">🟢 Ok</option><option value="annullato">🔴 No</option>
               </select>
            </div>
            <input type="text" placeholder="Titolo" required className="w-full p-4 bg-gray-100 rounded-2xl font-bold" value={newEvent.title} onChange={e => setNewEvent({...newEvent, title: e.target.value})} />
            <textarea placeholder="Note..." className="w-full p-4 bg-yellow-50 rounded-2xl min-h-[80px]" value={newEvent.notes} onChange={e => setNewEvent({...newEvent, notes: e.target.value})} />
            
            <div className="grid grid-cols-3 gap-2 bg-gray-50 p-3 rounded-2xl text-center">
              <div><label className="text-[9px] block">APERTURA</label><input type="time" className="bg-transparent font-bold" value={newEvent.timeApertura} onChange={e => setNewEvent({...newEvent, timeApertura: e.target.value})} /></div>
              <div className="border-x"><label className="text-[9px] block">GONGYO</label><input type="time" className="bg-transparent font-black" value={newEvent.timeGongyo} onChange={e => setNewEvent({...newEvent, timeGongyo: e.target.value})} /></div>
              <div><label className="text-[9px] block">FINE</label><input type="time" className="bg-transparent font-bold" value={newEvent.timeFine} onChange={e => setNewEvent({...newEvent, timeFine: e.target.value})} /></div>
            </div>

            <div className="bg-blue-50 p-4 rounded-2xl space-y-3">
              <div className="flex justify-between items-center"><label className="text-[10px] font-bold">DATA</label><input type="date" required className="p-2 rounded-lg font-bold" value={newEvent.date} onChange={e => setNewEvent({...newEvent, date: e.target.value})} /></div>
              {!editingId && (
                <>
                  <select className="w-full p-2 rounded-lg text-sm" value={newEvent.repeatType} onChange={e => setNewEvent({...newEvent, repeatType: e.target.value})}>
                    <option value="none">No ripetizione</option><option value="daily">Ogni giorno</option><option value="weekly">Ogni settimana</option><option value="custom">Giorni scelti</option>
                  </select>
                  {newEvent.repeatType === 'custom' && (
                    <div className="flex justify-between">{['D','L','M','M','G','V','S'].map((d, i) => (
                      <button key={i} type="button" onClick={() => toggleWeekDay(i)} className={`w-8 h-8 rounded-full text-[10px] font-bold ${newEvent.selectedWeekDays.includes(i) ? 'bg-blue-600 text-white' : 'bg-white'}`}>{d}</button>
                    ))}</div>
                  )}
                  {newEvent.repeatType !== 'none' && (
                    <div className="flex justify-between items-center"><label className="text-[10px] font-bold">FINO AL</label><input type="date" required className="p-2 rounded-lg" value={newEvent.repeatUntil} onChange={e => setNewEvent({...newEvent, repeatUntil: e.target.value})} /></div>
                  )}
                </>
              )}
            </div>

            <input type="text" placeholder="Luogo" className="w-full p-4 bg-gray-50 rounded-2xl" value={newEvent.location} onChange={e => setNewEvent({...newEvent, location: e.target.value})} />
            <input type="url" placeholder="Link Maps" className="w-full p-4 bg-gray-50 rounded-2xl" value={newEvent.mapLink} onChange={e => setNewEvent({...newEvent, mapLink: e.target.value})} />

            <div className="flex gap-3">
              <button type="button" onClick={closeModal} className="flex-1 p-4 font-bold">Annulla</button>
              <button type="submit" className="flex-1 p-4 bg-black text-white rounded-2xl font-bold">Salva</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}