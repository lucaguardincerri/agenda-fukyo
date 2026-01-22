import React, { useState, useEffect } from 'react';
import { db, auth } from "../firebase";
import { 
  collection, addDoc, query, onSnapshot, orderBy, 
  doc, updateDoc, deleteDoc 
} from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";

export default function Home() {
  const [user] = useAuthState(auth);
  const [events, setEvents] = useState([]);
  const [docs, setDocs] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  
  // Stato Form Evento
  const [newEvent, setNewEvent] = useState({
    title: '', category: 'riunioni', date: '', 
    timeApertura: '', timeGongyo: '', timeFine: '',
    location: '', mapLink: '', notes: ''
  });

  // Stato Form Documento (Link Drive)
  const [newDoc, setNewDoc] = useState({ title: '', url: '', description: '' });

  useEffect(() => {
    // Sincronizzazione Eventi
    const qEvents = query(collection(db, "events"), orderBy("date", "asc"));
    const unsubEvents = onSnapshot(qEvents, (snapshot) => {
      setEvents(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    // Sincronizzazione Documenti
    const qDocs = query(collection(db, "documents"));
    const unsubDocs = onSnapshot(qDocs, (snapshot) => {
      setDocs(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    return () => { unsubEvents(); unsubDocs(); };
  }, []);

  // --- GESTIONE EVENTI ---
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
    } catch (err) { alert("Errore nel salvataggio del documento"); }
  };

  const deleteDocument = async (id) => {
    if (window.confirm("Eliminare il link a questo documento?")) {
      await deleteDoc(doc(db, "documents", id));
    }
  };

  const renderColumn = (category, title, colorClass) => (
    <section className="flex-1 min-w-[300px]">
      <h2 className={`text-xl font-bold mb-6 pb-2 border-b-4 ${colorClass}`}>{title}</h2>
      <div className="space-y-4">
        {events.filter(e => e.category === category).map(event => (
          <div key={event.id} className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 relative group">
            {user && (
              <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={() => openEdit(event)} className="p-2 bg-gray-100 rounded-lg hover:bg-black hover:text-white">✏️</button>
                <button onClick={() => deleteEvent(event.id)} className="p-2 bg-gray-100 rounded-lg hover:bg-red-500 hover:text-white">🗑️</button>
              </div>
            )}
            <h3 className="font-bold text-gray-800 text-lg mb-2 pr-12">{event.title}</h3>
            <div className="flex items-center justify-between bg-gray-50 p-3 rounded-xl mb-4 text-[11px] font-mono">
              <div className="text-center flex-1"><span>APERTURA</span><br/>{event.timeApertura || '--:--'}</div>
              <div className="text-center flex-1 font-bold text-black border-x border-gray-200"><span>GONGYO</span><br/>{event.timeGongyo || '--:--'}</div>
              <div className="text-center flex-1"><span>FINE</span><br/>{event.timeFine || '--:--'}</div>
            </div>
            <div className="text-sm space-y-1 text-gray-600">
              <p>📅 {event.date ? new Date(event.date).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' }) : '---'}</p>
              <a href={event.mapLink} target="_blank" rel="noreferrer" className="text-blue-500 block">📍 {event.location || 'Posizione'}</a>
            </div>
          </div>
        ))}
      </div>
    </section>
  );

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-8">
      {/* Colonne Agenda */}
      <div className="flex flex-col md:flex-row gap-8 mb-20">
        {renderColumn('riunioni', 'Riunioni', 'border-zadankai text-zadankai')}
        {renderColumn('recitazioni', 'Recitazioni', 'border-recitazione text-recitazione')}
        {renderColumn('org', 'Organizzazione', 'border-org text-org')}
      </div>

      {/* Sezione Documenti */}
      <div className="bg-gray-50 p-6 md:p-10 rounded-[32px] border border-gray-200">
        <h3 className="text-center font-black text-gray-400 uppercase tracking-widest mb-10">Archivio Documenti</h3>
        
        {user && (
          <form onSubmit={handleSaveDoc} className="max-w-xl mx-auto mb-12 p-6 bg-white rounded-2xl shadow-md space-y-4">
            <h4 className="font-bold text-gray-700">Nuovo Link Documento (Drive)</h4>
            <input type="text" placeholder="Titolo Documento" className="w-full p-3 bg-gray-50 rounded-xl outline-none" required value={newDoc.title} onChange={e => setNewDoc({...newDoc, title: e.target.value})} />
            <input type="text" placeholder="Descrizione (es. Gosho di Febbraio)" className="w-full p-3 bg-gray-50 rounded-xl outline-none" value={newDoc.description} onChange={e => setNewDoc({...newDoc, description: e.target.value})} />
            <input type="url" placeholder="Incolla Link Google Drive" className="w-full p-3 bg-gray-50 rounded-xl outline-none border-2 border-blue-50 focus:border-blue-500" required value={newDoc.url} onChange={e => setNewDoc({...newDoc, url: e.target.value})} />
            <button type="submit" className="w-full p-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700">Aggiungi Documento</button>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {docs.map(doc => (
            <div key={doc.id} className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow relative group">
              {user && (
                <button onClick={() => deleteDocument(doc.id)} className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 p-1 text-xs text-red-400">Elimina</button>
              )}
              <div className="flex items-start gap-4">
                <div className="text-3xl">📄</div>
                <div>
                  <a href={doc.url} target="_blank" rel="noreferrer" className="font-bold text-blue-600 hover:underline leading-tight block mb-1">
                    {doc.title}
                  </a>
                  <p className="text-xs text-gray-500 leading-relaxed">{doc.description}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Pulsante floating "+" */}
      {user && (
        <button onClick={() => setIsModalOpen(true)} className="fixed bottom-8 right-8 bg-black text-white w-16 h-16 rounded-full shadow-2xl text-4xl flex items-center justify-center hover:scale-110 transition-transform z-50">+</button>
      )}

      {/* Modal Evento */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[60]">
          <form onSubmit={handleSubmitEvent} className="bg-white p-8 rounded-3xl max-w-md w-full space-y-4 shadow-2xl">
            <h2 className="text-2xl font-bold mb-4">{editingId ? "Modifica" : "Nuovo"} Appuntamento</h2>
            <input type="text" placeholder="Titolo" required className="w-full p-3 bg-gray-100 rounded-xl outline-none" value={newEvent.title} onChange={e => setNewEvent({...newEvent, title: e.target.value})} />
            
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[10px] font-bold text-gray-400 block text-center mb-1">APERTURA</label>
                <input type="time" className="w-full p-2 bg-gray-100 rounded-lg text-center" value={newEvent.timeApertura} onChange={e => setNewEvent({...newEvent, timeApertura: e.target.value})} />
              </div>
              <div>
                <label className="text-[10px] font-bold text-gray-400 block text-center mb-1">GONGYO</label>
                <input type="time" className="w-full p-2 bg-gray-100 rounded-lg text-center font-bold" value={newEvent.timeGongyo} onChange={e => setNewEvent({...newEvent, timeGongyo: e.target.value})} />
              </div>
              <div>
                <label className="text-[10px] font-bold text-gray-400 block text-center mb-1">FINE</label>
                <input type="time" className="w-full p-2 bg-gray-100 rounded-lg text-center" value={newEvent.timeFine} onChange={e => setNewEvent({...newEvent, timeFine: e.target.value})} />
              </div>
            </div>

            <input type="date" required className="w-full p-3 bg-gray-100 rounded-xl outline-none" value={newEvent.date} onChange={e => setNewEvent({...newEvent, date: e.target.value})} />
            <input type="text" placeholder="Luogo" className="w-full p-3 bg-gray-100 rounded-xl outline-none" value={newEvent.location} onChange={e => setNewEvent({...newEvent, location: e.target.value})} />
            <input type="url" placeholder="Link Google Maps" className="w-full p-3 bg-gray-100 rounded-xl outline-none" value={newEvent.mapLink} onChange={e => setNewEvent({...newEvent, mapLink: e.target.value})} />
            <textarea placeholder="Note" className="w-full p-3 bg-gray-100 rounded-xl outline-none" value={newEvent.notes} onChange={e => setNewEvent({...newEvent, notes: e.target.value})} />

            <div className="flex gap-3 pt-4">
              <button type="button" onClick={closeModal} className="flex-1 p-3 text-gray-400 font-bold">Annulla</button>
              <button type="submit" className="flex-1 p-3 bg-black text-white rounded-2xl font-bold">Salva</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}