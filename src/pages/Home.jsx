import React, { useState, useEffect } from 'react';
import { db, auth } from "../firebase";
import { 
  collection, addDoc, query, onSnapshot, orderBy, 
  doc, updateDoc, deleteDoc 
} from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";

export default function Home() {
  // --- STATO E AUTENTICAZIONE ---
  const [user] = useAuthState(auth); // Controlla se l'admin è loggato
  const [events, setEvents] = useState([]); // Dati degli eventi
  const [docs, setDocs] = useState([]); // Dati dei documenti (link Drive)
  const [isModalOpen, setIsModalOpen] = useState(false); // Gestione finestra popup
  const [editingId, setEditingId] = useState(null); // ID per la modifica
  
  // --- STATO MODULI (FORM) ---
  const [newEvent, setNewEvent] = useState({
    title: '', category: 'riunioni', date: '', 
    timeApertura: '', timeGongyo: '', timeFine: '',
    location: '', mapLink: '', notes: ''
  });

  const [newDoc, setNewDoc] = useState({ title: '', url: '', description: '' });

  // --- SINCRONIZZAZIONE DATI IN TEMPO REALE ---
  useEffect(() => {
    // Sincronizza Eventi (ordinati per data)
    const qEvents = query(collection(db, "events"), orderBy("date", "asc"));
    const unsubEvents = onSnapshot(qEvents, (snapshot) => {
      setEvents(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    // Sincronizza Documenti
    const qDocs = query(collection(db, "documents"));
    const unsubDocs = onSnapshot(qDocs, (snapshot) => {
      setDocs(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    return () => { unsubEvents(); unsubDocs(); };
  }, []);

  // --- GESTIONE EVENTI (SAVE/EDIT/DELETE) ---
  const handleSubmitEvent = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await updateDoc(doc(db, "events", editingId), newEvent);
      } else {
        await addDoc(collection(db, "events"), newEvent);
      }
      closeModal();
    } catch (err) { alert("Errore nel salvataggio"); }
  };

  const deleteEvent = async (id) => {
    if (window.confirm("Vuoi davvero eliminare questo evento?")) {
      await deleteDoc(doc(db, "events", id));
    }
  };

  const openEdit = (event) => {
    setNewEvent(event);
    setEditingId(event.id);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingId(null);
    setNewEvent({ title: '', category: 'riunioni', date: '', timeApertura: '', timeGongyo: '', timeFine: '', location: '', mapLink: '', notes: '' });
  };

  // --- GESTIONE DOCUMENTI ---
  const handleSaveDoc = async (e) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, "documents"), newDoc);
      setNewDoc({ title: '', url: '', description: '' });
    } catch (err) { alert("Errore nel salvataggio documento"); }
  };

  const deleteDocument = async (id) => {
    if (window.confirm("Eliminare questo link?")) {
      await deleteDoc(doc(db, "documents", id));
    }
  };

  // --- COMPONENTE COLONNA (CENTRATURA TITOLI) ---
  const renderColumn = (category, title, colorClass) => (
    <section className="flex-1 min-w-[300px]">
      <h2 className={`text-xl font-black mb-8 pb-3 border-b-2 text-center uppercase tracking-[0.15em] ${colorClass}`}>
        {title}
      </h2>
      <div className="space-y-6">
        {events.filter(e => e.category === category).map(event => (
          <div key={event.id} className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 relative group hover:shadow-md transition-all text-center">
            {user && (
              <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={() => openEdit(event)} className="p-2 bg-gray-50 rounded-lg hover:bg-black hover:text-white">✏️</button>
                <button onClick={() => deleteEvent(event.id)} className="p-2 bg-gray-50 rounded-lg hover:bg-red-500 hover:text-white">🗑️</button>
              </div>
            )}
            <h3 className="font-bold text-gray-800 text-lg mb-2">{event.title}</h3>
            
            <div className="flex items-center justify-between bg-gray-50 p-3 rounded-xl mb-4 text-[15px] font-mono border border-gray-100 mx-2">
              <div className="text-center flex-1"><span>APERTURA</span><br/>{event.timeApertura || '--:--'}</div>
              <div className="text-center flex-1 font-bold text-black border-x border-gray-200"><span>GONGYO</span><br/>{event.timeGongyo || '--:--'}</div>
              <div className="text-center flex-1"><span>FINE</span><br/>{event.timeFine || '--:--'}</div>
            </div>

            <div className="text-sm space-y-2 text-gray-600 px-4">
              <p className="font-medium text-gray-900 capitalize">
                📅 {event.date ? new Date(event.date).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }) : '---'}
              </p>
              <a href={event.mapLink} target="_blank" rel="noreferrer" className="text-blue-500 hover:underline block truncate">
                📍 {event.location || 'Posizione non inserita'}
              </a>
            </div>
          </div>
        ))}
      </div>
    </section>
  );

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-8 font-sans antialiased text-gray-900">
      
      {/* HEADER CENTRATO */}
      <header className="mb-16 mt-8">
        <h1 className="text-3xl md:text-4xl font-black text-center uppercase tracking-tighter text-gray-800">
          <span className="text-blue-600">Agenda</span>
        </h1>
        <div className="w-24 h-1.5 bg-blue-600 mx-auto mt-4 rounded-full"></div>
      </header>

      {/* AGENDA A COLONNE */}
      <div className="flex flex-col md:flex-row gap-10 mb-24">
        {renderColumn('riunioni', 'Riunioni', 'border-zadankai text-zadankai')}
        {renderColumn('recitazioni', 'Recitazioni', 'border-recitazione text-recitazione')}
        {renderColumn('org', 'Organizzazione', 'border-org text-org')}
      </div>

      {/* SEZIONE DOCUMENTI (CARD VERTICALI E CENTRATE) */}
      <div className="bg-gray-50 p-8 md:p-12 rounded-[40px] border border-gray-100">
        <h3 className="text-center font-bold text-gray-400 uppercase tracking-[0.2em] mb-12 text-sm">
          Archivio Documenti e Risorse
        </h3>
        
        {user && (
          <form onSubmit={handleSaveDoc} className="max-w-xl mx-auto mb-16 p-8 bg-white rounded-3xl shadow-xl space-y-5">
             <h4 className="font-extrabold text-gray-800 text-center uppercase text-xs tracking-widest">Aggiungi Link Drive</h4>
            <input type="text" placeholder="Titolo" className="w-full p-4 bg-gray-50 rounded-2xl" required value={newDoc.title} onChange={e => setNewDoc({...newDoc, title: e.target.value})} />
            <input type="text" placeholder="Descrizione" className="w-full p-4 bg-gray-50 rounded-2xl" value={newDoc.description} onChange={e => setNewDoc({...newDoc, description: e.target.value})} />
            <input type="url" placeholder="Incolla Link Google Drive" className="w-full p-4 bg-gray-50 rounded-2xl border-2 border-blue-50" required value={newDoc.url} onChange={e => setNewDoc({...newDoc, url: e.target.value})} />
            <button type="submit" className="w-full p-4 bg-blue-600 text-white rounded-2xl font-bold hover:bg-blue-700">Aggiungi Documento</button>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {docs.map(doc => (
            <div key={doc.id} className="bg-white p-6 rounded-3xl border border-gray-50 shadow-sm hover:shadow-xl transition-all group relative text-center">
              {user && (
                <button onClick={() => deleteDocument(doc.id)} className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 p-2 text-red-300 hover:text-red-500">🗑️</button>
              )}
              <div className="text-4xl mb-4 bg-blue-50 w-16 h-16 flex items-center justify-center rounded-2xl mx-auto">📄</div>
              <a href={doc.url} target="_blank" rel="noreferrer" className="font-bold text-gray-900 hover:text-blue-600 mb-2 text-lg block">{doc.title}</a>
              <p className="text-sm text-gray-400">{doc.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* FAB - BOTTONE AGGIUNGI */}
      {user && (
        <button onClick={() => setIsModalOpen(true)} className="fixed bottom-8 right-8 bg-black text-white w-16 h-16 rounded-full shadow-2xl text-4xl flex items-center justify-center hover:scale-110 transition-transform z-50">+</button>
      )}

      {/* MODAL EVENTO CON SELETTORE COLORATO */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[60]">
          <form onSubmit={handleSubmitEvent} className="bg-white p-8 rounded-[2.5rem] max-w-md w-full space-y-5 shadow-2xl overflow-y-auto max-h-[90vh]">
            <h2 className="text-2xl font-black text-center uppercase">{editingId ? "Modifica" : "Nuovo"} Evento</h2>
            
            {/* SELETTORE CATEGORIA COLORATO */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-gray-400 ml-1 uppercase">Categoria Colonna</label>
              <select 
                className={`w-full p-4 rounded-2xl outline-none font-bold transition-colors appearance-none cursor-pointer border-r-[16px] border-transparent
                  ${newEvent.category === 'riunioni' ? 'bg-red-50 text-red-600' : ''}
                  ${newEvent.category === 'recitazioni' ? 'bg-yellow-50 text-yellow-600' : ''}
                  ${newEvent.category === 'org' ? 'bg-blue-50 text-blue-600' : ''}
                `}
                value={newEvent.category}
                onChange={e => setNewEvent({...newEvent, category: e.target.value})}
              >
                <option value="riunioni">🔴 Riunione / Studio</option>
                <option value="recitazioni">🟡 Recitazione / Daimoku</option>
                <option value="org">🔵 Organizzazione</option>
              </select>
            </div>

            <input type="text" placeholder="Titolo" required className="w-full p-4 bg-gray-50 rounded-2xl" value={newEvent.title} onChange={e => setNewEvent({...newEvent, title: e.target.value})} />
            
            <div className="grid grid-cols-3 gap-2">
              <div className="text-center">
                <label className="text-[9px] font-bold text-gray-400 uppercase">Apertura</label>
                <input type="time" className="w-full p-2 bg-gray-50 rounded-xl text-center" value={newEvent.timeApertura} onChange={e => setNewEvent({...newEvent, timeApertura: e.target.value})} />
              </div>
              <div className="text-center">
                <label className="text-[9px] font-bold text-gray-400 uppercase">Gongyo</label>
                <input type="time" className="w-full p-2 bg-gray-50 rounded-xl text-center font-bold" value={newEvent.timeGongyo} onChange={e => setNewEvent({...newEvent, timeGongyo: e.target.value})} />
              </div>
              <div className="text-center">
                <label className="text-[9px] font-bold text-gray-400 uppercase">Fine</label>
                <input type="time" className="w-full p-2 bg-gray-50 rounded-xl text-center" value={newEvent.timeFine} onChange={e => setNewEvent({...newEvent, timeFine: e.target.value})} />
              </div>
            </div>

            <input type="date" required className="w-full p-4 bg-gray-50 rounded-2xl font-sans" value={newEvent.date} onChange={e => setNewEvent({...newEvent, date: e.target.value})} />
            <input type="text" placeholder="Luogo" className="w-full p-4 bg-gray-50 rounded-2xl" value={newEvent.location} onChange={e => setNewEvent({...newEvent, location: e.target.value})} />
            <input type="url" placeholder="Link Google Maps" className="w-full p-4 bg-gray-50 rounded-2xl" value={newEvent.mapLink} onChange={e => setNewEvent({...newEvent, mapLink: e.target.value})} />

            <div className="flex gap-3 pt-4">
              <button type="button" onClick={closeModal} className="flex-1 p-4 text-gray-400 font-bold hover:text-gray-600">Annulla</button>
              <button type="submit" className="flex-1 p-4 bg-black text-white rounded-2xl font-bold shadow-lg">Salva</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}