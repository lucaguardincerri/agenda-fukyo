import React, { useState, useEffect } from 'react';
import { db, auth } from "../firebase";
import { 
  collection, addDoc, query, onSnapshot, orderBy, 
  doc, updateDoc, deleteDoc, where, getDocs, writeBatch 
} from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";

export default function Home() {
  const [user] = useAuthState(auth);
  const [events, setEvents] = useState([]);
  const [docs, setDocs] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingDocId, setEditingDocId] = useState(null); // Nuovo stato per modifica doc

  const [currentDate, setCurrentDate] = useState(new Date()); 
  const [filterStatus, setFilterStatus] = useState('tutti');

  const [newEvent, setNewEvent] = useState({
    title: '', category: 'riunioni', date: '', 
    timeApertura: '', timeGongyo: '', timeFine: '',
    location: '', mapLink: '', notes: '',
    status: 'da_confermare',
    repeatType: 'none', repeatUntil: '', selectedWeekDays: [] 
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

  // --- LOGICA EVENTI ---
  const handleSubmitEvent = async (e) => {
    e.preventDefault();
    try {
      const seriesId = Date.now().toString();
      const baseEventData = {
          title: newEvent.title, category: newEvent.category,
          timeApertura: newEvent.timeApertura, timeGongyo: newEvent.timeGongyo, timeFine: newEvent.timeFine,
          location: newEvent.location, mapLink: newEvent.mapLink, notes: newEvent.notes,
          status: newEvent.status || 'da_confermare',
      };

      if (editingId) {
        await updateDoc(doc(db, "events", editingId), baseEventData);
      } else {
        const finalBaseData = newEvent.repeatType !== 'none' ? { ...baseEventData, seriesId } : baseEventData;
        await addDoc(collection(db, "events"), { ...finalBaseData, date: newEvent.date });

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
              await addDoc(collection(db, "events"), { ...finalBaseData, date: loopDate.toISOString().split('T')[0] });
            }
            loopDate.setDate(loopDate.getDate() + 1);
          }
        }
      }
      closeModal();
    } catch (err) { alert("Errore: " + err.message); }
  };

  const deleteEventHandler = async (event) => {
    if (!event.seriesId) {
      if (window.confirm("Eliminare questo evento?")) await deleteDoc(doc(db, "events", event.id));
      return;
    }
    const choice = window.confirm("Serie rilevata.\n\nOK: Elimina tutta la serie\nANNULLA: Elimina solo questo");
    if (choice) {
      const q = query(collection(db, "events"), where("seriesId", "==", event.seriesId));
      const snapshot = await getDocs(q);
      const batch = writeBatch(db);
      snapshot.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    } else {
      if (window.confirm("Eliminare solo questo evento?")) await deleteDoc(doc(db, "events", event.id));
    }
  };

  // --- LOGICA DOCUMENTI (AGGIORNATA) ---
  const handleSaveDoc = async (e) => {
    e.preventDefault();
    try {
      if (editingDocId) {
        // Aggiorna documento esistente
        await updateDoc(doc(db, "documents", editingDocId), newDoc);
        setEditingDocId(null);
      } else {
        // Aggiungi nuovo
        await addDoc(collection(db, "documents"), newDoc);
      }
      setNewDoc({ title: '', url: '', description: '' });
    } catch (err) { alert("Errore durante il salvataggio del documento"); }
  };

  const openEditDoc = (document) => {
    setNewDoc({ title: document.title, url: document.url, description: document.description || '' });
    setEditingDocId(document.id);
    // Scorre la pagina fino al form per comodità
    window.scrollTo({ top: document.getElementById('doc-form')?.offsetTop - 100, behavior: 'smooth' });
  };

  const deleteDocument = async (id) => {
    if (window.confirm("Eliminare questo materiale?")) await deleteDoc(doc(db, "documents", id));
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
                    <button onClick={() => deleteEventHandler(event)} className="p-2 bg-gray-100 rounded-lg hover:bg-red-500 hover:text-white">🗑️</button>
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
                  {event.location && <a href={event.mapLink} target="_blank" rel="noreferrer" className="text-blue-500 block truncate italic">📍 {event.location}</a>}
                  {event.notes && <div className="mt-3 text-[11px] text-left bg-yellow-50 p-4 rounded-xl border border-yellow-100 text-gray-700 whitespace-pre-wrap">📝 {event.notes}</div>}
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
        <div className="inline-flex flex-col md:flex-row items-center bg-white p-2 rounded-3xl shadow-lg gap-4 border border-gray-100">
          <div className="flex items-center gap-4 bg-gray-50 px-6 py-2 rounded-2xl">
            <button onClick={() => changeMonth(-1)} className="hover:scale-125 transition-transform">⬅️</button>
            <h2 className="text-xl font-bold uppercase min-w-[150px]">{currentDate.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })}</h2>
            <button onClick={() => changeMonth(1)} className="hover:scale-125 transition-transform">➡️</button>
          </div>
          <select className="p-3 bg-gray-50 rounded-2xl font-bold text-sm outline-none" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="tutti">👁️ Tutti</option>
            <option value="da_confermare">🟠 In attesa</option>
            <option value="confermato">🟢 Ok</option>
          </select>
        </div>
      </header>

      {/* AGENDA */}
      <div className="flex flex-col md:flex-row gap-10 mb-24">
        {renderColumn('riunioni', 'Riunioni', 'border-red-500 text-red-500')}
        {renderColumn('recitazioni', 'Recitazioni', 'border-yellow-500 text-yellow-500')}
        {renderColumn('org', 'Organizzazione', 'border-blue-500 text-blue-500')}
      </div>

      {/* SEZIONE MATERIALI */}
      <div className="bg-gray-50 p-8 md:p-12 rounded-[40px] border border-gray-100">
        <h3 className="text-center font-bold text-gray-400 uppercase tracking-[0.2em] mb-12 text-sm">Materiali e Documenti</h3>
        
        {user && (
          <form id="doc-form" onSubmit={handleSaveDoc} className="max-w-xl mx-auto mb-16 p-8 bg-white rounded-3xl shadow-xl space-y-4 border-2 border-blue-100">
            <h4 className="text-center font-black uppercase text-xs">
              {editingDocId ? '📝 Modifica Materiale' : '➕ Nuovo Materiale'}
            </h4>
            <input type="text" placeholder="Titolo" required className="w-full p-4 bg-gray-50 rounded-2xl" value={newDoc.title} onChange={e => setNewDoc({...newDoc, title: e.target.value})} />
            <input type="text" placeholder="Descrizione breve" className="w-full p-4 bg-gray-50 rounded-2xl" value={newDoc.description} onChange={e => setNewDoc({...newDoc, description: e.target.value})} />
            <input type="url" placeholder="Link (Drive, Dropbox, etc)" required className="w-full p-4 bg-gray-50 rounded-2xl border-2 border-blue-50" value={newDoc.url} onChange={e => setNewDoc({...newDoc, url: e.target.value})} />
            
            <div className="flex gap-2">
              <button type="submit" className="flex-2 w-full p-4 bg-blue-600 text-white rounded-2xl font-bold hover:bg-blue-700 transition-colors">
                {editingDocId ? 'Aggiorna Materiale' : 'Aggiungi Materiale'}
              </button>
              {editingDocId && (
                <button type="button" onClick={() => {setEditingDocId(null); setNewDoc({title:'', url:'', description:''})}} className="flex-1 p-4 bg-gray-100 rounded-2xl font-bold">Annulla</button>
              )}
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {docs.map(docItem => (
            <div key={docItem.id} className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm relative group text-center transition-all hover:shadow-md">
              {user && (
                <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => openEditDoc(docItem)} className="text-gray-400 hover:text-blue-500">✏️</button>
                  <button onClick={() => deleteDocument(docItem.id)} className="text-gray-400 hover:text-red-500">🗑️</button>
                </div>
              )}
              <div className="text-3xl mb-3">📄</div>
              <a href={docItem.url} target="_blank" rel="noreferrer" className="font-bold text-gray-900 hover:text-blue-600 block text-lg">{docItem.title}</a>
              <p className="text-sm text-gray-400 mt-1">{docItem.description}</p>
            </div>
          ))}
        </div>
      </div>

      {user && <button onClick={() => setIsModalOpen(true)} className="fixed bottom-8 right-8 bg-black text-white w-16 h-16 rounded-full shadow-2xl text-4xl flex items-center justify-center z-50 hover:scale-110 transition-transform">+</button>}

      {/* MODALE EVENTI (INVARIATO) */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[60]">
          <form onSubmit={handleSubmitEvent} className="bg-white p-6 rounded-[2.5rem] max-w-lg w-full space-y-4 shadow-2xl overflow-y-auto max-h-[90vh]">
            <h2 className="text-2xl font-black text-center uppercase">{editingId ? 'Modifica' : 'Nuovo'} Evento</h2>
            <div className="grid grid-cols-2 gap-4">
               <select className="p-3 bg-gray-50 rounded-xl font-bold outline-none" value={newEvent.category} onChange={e => setNewEvent({...newEvent, category: e.target.value})}>
                  <option value="riunioni">🔴 Riunione</option><option value="recitazioni">🟡 Recitazione</option><option value="org">🔵 Org</option>
               </select>
               <select className="p-3 bg-gray-50 rounded-xl font-bold outline-none" value={newEvent.status} onChange={e => setNewEvent({...newEvent, status: e.target.value})}>
                  <option value="da_confermare">🟠 Attesa</option><option value="confermato">🟢 Ok</option><option value="annullato">🔴 No</option>
               </select>
            </div>
            <input type="text" placeholder="Titolo" required className="w-full p-4 bg-gray-100 rounded-2xl font-bold" value={newEvent.title} onChange={e => setNewEvent({...newEvent, title: e.target.value})} />
            <textarea placeholder="Note o verbale..." className="w-full p-4 bg-yellow-50 rounded-2xl min-h-[100px] border border-yellow-100" value={newEvent.notes} onChange={e => setNewEvent({...newEvent, notes: e.target.value})} />
            <div className="grid grid-cols-3 gap-2 bg-gray-50 p-3 rounded-2xl text-center">
              <div><label className="text-[9px] block text-gray-400">APERTURA</label><input type="time" className="bg-transparent font-bold w-full text-center" value={newEvent.timeApertura} onChange={e => setNewEvent({...newEvent, timeApertura: e.target.value})} /></div>
              <div className="border-x border-gray-200"><label className="text-[9px] block text-gray-400">GONGYO</label><input type="time" className="bg-transparent font-black w-full text-center" value={newEvent.timeGongyo} onChange={e => setNewEvent({...newEvent, timeGongyo: e.target.value})} /></div>
              <div><label className="text-[9px] block text-gray-400">FINE</label><input type="time" className="bg-transparent font-bold w-full text-center" value={newEvent.timeFine} onChange={e => setNewEvent({...newEvent, timeFine: e.target.value})} /></div>
            </div>
            <div className="bg-blue-50 p-4 rounded-2xl space-y-3 border border-blue-100">
              <div className="flex justify-between items-center"><label className="text-[10px] font-bold text-blue-500">DATA</label><input type="date" required className="p-2 rounded-lg font-bold" value={newEvent.date} onChange={e => setNewEvent({...newEvent, date: e.target.value})} /></div>
              {!editingId && (
                <>
                  <select className="w-full p-2 rounded-lg text-sm font-bold bg-white" value={newEvent.repeatType} onChange={e => setNewEvent({...newEvent, repeatType: e.target.value})}>
                    <option value="none">No ripetizione</option><option value="daily">Ogni giorno</option><option value="weekly">Ogni settimana</option><option value="custom">Giorni scelti</option>
                  </select>
                  {newEvent.repeatType === 'custom' && (
                    <div className="flex justify-between">{['D','L','M','M','G','V','S'].map((d, i) => (
                      <button key={i} type="button" onClick={() => toggleWeekDay(i)} className={`w-8 h-8 rounded-full text-[10px] font-bold ${newEvent.selectedWeekDays.includes(i) ? 'bg-blue-600 text-white' : 'bg-white text-gray-400'}`}>{d}</button>
                    ))}</div>
                  )}
                  {newEvent.repeatType !== 'none' && (
                    <div className="flex justify-between items-center pt-2"><label className="text-[10px] font-bold text-red-400 uppercase">Fino al</label><input type="date" required className="p-2 rounded-lg font-bold border border-red-100" value={newEvent.repeatUntil} onChange={e => setNewEvent({...newEvent, repeatUntil: e.target.value})} /></div>
                  )}
                </>
              )}
            </div>
            <input type="text" placeholder="Luogo" className="w-full p-4 bg-gray-50 rounded-2xl" value={newEvent.location} onChange={e => setNewEvent({...newEvent, location: e.target.value})} />
            <input type="url" placeholder="Link Maps" className="w-full p-4 bg-gray-50 rounded-2xl" value={newEvent.mapLink} onChange={e => setNewEvent({...newEvent, mapLink: e.target.value})} />
            <div className="flex gap-3 pt-4">
              <button type="button" onClick={closeModal} className="flex-1 p-4 font-bold text-gray-400">Annulla</button>
              <button type="submit" className="flex-1 p-4 bg-black text-white rounded-2xl font-bold shadow-xl">Salva</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}