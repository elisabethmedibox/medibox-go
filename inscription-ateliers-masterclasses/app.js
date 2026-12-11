/* ============================================================
   Ateliers et masterclasses · inscription des étudiants externes

   ⛔ Cette page ne lit ni n'écrit jamais une table : tout passe par l'Edge
   Function `evenements-externes` (règle 6). Aucune clé n'est nécessaire.
   Les textes venus de la base sont posés avec textContent, jamais en HTML.
   ============================================================ */

const FONCTION = 'https://uozfgssyswxjapscklan.supabase.co/functions/v1/evenements-externes';

const zone = document.getElementById('zoneSeances');
const form = document.getElementById('seanceForm');
const msg = document.getElementById('msg');
const btn = document.getElementById('btnSubmit');

async function appeler(corps) {
  const r = await fetch(FONCTION, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corps)
  });
  let data = {};
  try { data = await r.json(); } catch (e) { /* réponse illisible */ }
  return { ok: r.ok, data };
}

function afficherMessage(texte, erreur) {
  msg.textContent = texte;
  msg.className = 'msg show ' + (erreur ? 'error' : 'info');
}

function quand(s) {
  const opts = { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'America/Guadeloupe' };
  const debut = new Intl.DateTimeFormat('fr-FR', opts).format(new Date(s.date_debut));
  if (!s.date_fin) return debut;
  const fin = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Guadeloupe' }).format(new Date(s.date_fin));
  return debut + ' – ' + fin;
}

function prix(s) {
  let montant = null;
  if (s.prix_centimes === 0) montant = 'Gratuit';
  else if (s.prix_centimes > 0) montant = (s.prix_centimes / 100).toLocaleString('fr-FR') + ' €';
  if (montant && s.prix_mention) return montant + ' · ' + s.prix_mention;
  return montant || s.prix_mention || 'Tarif communiqué après inscription';
}

function ligne(classe, texte) {
  const e = document.createElement('span');
  e.className = classe;
  e.textContent = texte;
  return e;
}

function carte(s) {
  const label = document.createElement('label');
  label.className = 'seance' + (s.complet ? ' is-complet' : '');
  const radio = document.createElement('input');
  radio.type = 'radio';
  radio.name = 'seance';
  radio.value = s.id;
  radio.disabled = s.complet;
  radio.dataset.niveaux = (s.niveaux || []).join(',');
  radio.addEventListener('change', filtrerNiveaux);
  const corps = document.createElement('span');
  corps.appendChild(ligne('seance-nature', s.nature === 'masterclasse' ? 'Masterclasse' : 'Atelier pratique'));
  corps.appendChild(ligne('seance-titre', s.titre));
  corps.appendChild(ligne('seance-quand', quand(s) + (s.lieu ? ' · ' + s.lieu : '')));
  if (s.niveaux && s.niveaux.length && s.niveaux.length < 5) corps.appendChild(ligne('seance-desc', 'Pour les étudiants de ' + s.niveaux.join(', ')));
  if (s.description) corps.appendChild(ligne('seance-desc', s.description));
  corps.appendChild(ligne('seance-prix', s.complet ? 'Séance complète' : prix(s)));
  label.append(radio, corps);
  return label;
}

// Ne propose dans le menu que les niveaux auxquels la séance choisie s'adresse.
function filtrerNiveaux() {
  const choix = form.querySelector('input[name="seance"]:checked');
  const ok = choix && choix.dataset.niveaux ? choix.dataset.niveaux.split(',') : null;
  const select = form.niveau;
  Array.from(select.options).forEach(o => {
    o.hidden = o.disabled = !!(ok && o.value && !ok.includes(o.value));
  });
  if (select.selectedOptions[0] && select.selectedOptions[0].disabled) select.value = '';
}

async function charger() {
  const { ok, data } = await appeler({ action: 'lister' });
  zone.textContent = '';
  if (!ok || !data.seances) {
    zone.appendChild(Object.assign(document.createElement('p'), { className: 'aucune-seance', textContent: 'Impossible de charger les séances pour le moment. Réessaie dans quelques instants.' }));
    btn.disabled = true;
    return;
  }
  if (data.seances.length === 0) {
    zone.appendChild(Object.assign(document.createElement('p'), { className: 'aucune-seance', textContent: 'Aucune séance n\'est ouverte aux inscriptions pour le moment. Reviens bientôt !' }));
    btn.disabled = true;
    return;
  }
  data.seances.forEach(s => zone.appendChild(carte(s)));
}

form.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  msg.className = 'msg';
  const choix = form.querySelector('input[name="seance"]:checked');
  if (!choix) return afficherMessage('Choisis une séance.', true);

  btn.disabled = true;
  btn.textContent = 'Envoi…';
  const { ok, data } = await appeler({
    action: 'inscrire',
    evenement_id: Number(choix.value),
    prenom: form.prenom.value,
    nom: form.nom.value,
    email: form.email.value,
    telephone: form.telephone.value,
    niveau: form.niveau.value,
    universite: form.universite.value,
    site: form.site.value
  });
  btn.disabled = false;
  btn.textContent = 'Je réserve ma place';

  if (!ok || !data.ok) {
    return afficherMessage(data.erreur || 'Une erreur est survenue, réessaie.', true);
  }
  form.hidden = true;
  document.getElementById('successBox').hidden = false;
  document.getElementById('successText').textContent = data.courriel_envoye
    ? 'Nous te confirmons ta place par e-mail. Un message vient de t\'être envoyé.'
    : 'Nous te confirmons ta place par e-mail très bientôt.';
});

charger();
