/* ============================================================
   Ateliers et masterclasses · inscription des étudiants externes

   ⛔ Cette page ne lit ni n'écrit jamais une table : tout passe par l'Edge
   Function `evenements-externes` (règle 6). Aucune clé n'est nécessaire.
   Les textes venus de la base sont posés avec textContent, jamais en HTML.

   Les vignettes viennent de la base de l'application :
   - le catalogue des ateliers (ateliers_pratiques, un tag par niveau) ;
   - la séance ouverte qui porte chaque atelier, s'il y en a une ;
   - les autres séances ouvertes (masterclasses…).
   ============================================================ */

const FONCTION = 'https://uozfgssyswxjapscklan.supabase.co/functions/v1/evenements-externes';
const NIVEAUX = ['P2', 'D1', 'D2', 'D3', 'D4'];
const TZ = 'America/Guadeloupe';

const zone = document.getElementById('vignettes');
const zoneFiltres = document.getElementById('filtres');
const form = document.getElementById('seanceForm');
const msg = document.getElementById('msg');
const btn = document.getElementById('btnSubmit');
const choisie = document.getElementById('seanceChoisie');
const champSeance = document.getElementById('evenementId');

let cartes = [];
let filtreActif = 'tous';
let niveauxDeLaSeance = null;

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

function el(tag, classe, texte) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texte != null) e.textContent = texte;
  return e;
}

const fmt = (opts) => new Intl.DateTimeFormat('fr-FR', Object.assign({ timeZone: TZ }, opts));

function prix(s) {
  let montant = null;
  if (s.prix_centimes === 0) montant = 'Gratuit';
  else if (s.prix_centimes > 0) montant = (s.prix_centimes / 100).toLocaleString('fr-FR') + ' €';
  if (montant && s.prix_mention) return montant + ' · ' + s.prix_mention;
  return montant || s.prix_mention || 'Tarif communiqué après inscription';
}

function duree(min) {
  if (!min) return '';
  return min % 60 === 0 ? (min / 60) + ' h' : Math.floor(min / 60) + ' h ' + (min % 60);
}

// ── Données : une carte par atelier du catalogue, plus les séances hors catalogue ──
function composer(data) {
  const parId = new Map((data.seances || []).map(s => [s.id, s]));
  const liste = [];
  (data.ateliers || []).forEach(a => {
    const seance = a.seance_id ? parId.get(a.seance_id) || null : null;
    liste.push({
      nature: 'atelier',
      titre: a.titre,
      precision: a.precision,
      duree: a.duree_minutes,
      niveaux: seance && seance.niveaux && seance.niveaux.length ? seance.niveaux : [a.niveau],
      seance
    });
  });
  (data.autres || []).forEach(s => liste.push({
    nature: s.nature, titre: s.titre, precision: null, duree: null,
    niveaux: s.niveaux && s.niveaux.length ? s.niveaux : NIVEAUX, seance: s
  }));
  // Les séances réservables d'abord, par date ; ensuite le catalogue dans son ordre.
  const rang = (c) => c.seance ? 0 : 1;
  return liste
    .map((c, i) => ({ c, i }))
    .sort((x, y) => rang(x.c) - rang(y.c) ||
      (x.c.seance && y.c.seance ? new Date(x.c.seance.date_debut) - new Date(y.c.seance.date_debut) : 0) ||
      x.i - y.i)
    .map(x => x.c);
}

function vignette(c) {
  const s = c.seance;
  const carte = el('article', 'vig');
  const haut = el('div', 'vig-haut');
  haut.style.background = c.nature === 'masterclasse' ? '#f34c4b' : '#0d9488';
  if (s) {
    const d = new Date(s.date_debut);
    haut.appendChild(el('div', 'vig-jour', fmt({ weekday: 'short' }).format(d).replace('.', '')));
    haut.appendChild(el('div', 'vig-date', fmt({ day: 'numeric' }).format(d)));
    haut.appendChild(el('div', 'vig-mois', fmt({ month: 'short' }).format(d).replace('.', '')));
  } else {
    haut.appendChild(el('div', 'vig-jour', 'Date'));
    haut.appendChild(el('div', 'vig-date avenir', '?'));
    haut.appendChild(el('div', 'vig-mois', 'à venir'));
  }
  carte.appendChild(haut);

  const corps = el('div', 'vig-corps');
  const tags = el('div', 'vig-tags');
  tags.appendChild(el('span', 'tag tag-type' + (c.nature === 'masterclasse' ? ' masterclasse' : ''),
    c.nature === 'masterclasse' ? '🎓 Masterclasse' : '🩺 Atelier pratique'));
  c.niveaux.forEach(n => tags.appendChild(el('span', 'tag tag-niveau', n)));
  corps.appendChild(tags);
  corps.appendChild(el('div', 'vig-titre', c.titre));
  if (c.precision) corps.appendChild(el('div', 'vig-info', c.precision));
  if (s) {
    const h = fmt({ hour: '2-digit', minute: '2-digit' });
    const horaire = s.date_fin ? h.format(new Date(s.date_debut)) + ' – ' + h.format(new Date(s.date_fin)) : h.format(new Date(s.date_debut));
    corps.appendChild(el('div', 'vig-info', '🕐 ' + horaire));
    if (s.lieu) corps.appendChild(el('div', 'vig-info', '📍 ' + s.lieu));
    corps.appendChild(el('div', 'vig-prix', '💶 ' + prix(s)));
    if (s.places_restantes != null) {
      corps.appendChild(el('div', 'vig-info', s.complet ? '🎟️ Complet' :
        '🎟️ ' + s.places_restantes + (s.places_restantes > 1 ? ' places restantes' : ' place restante')));
    }
  } else if (c.duree) {
    corps.appendChild(el('div', 'vig-info', '⏱ ' + duree(c.duree)));
  }
  carte.appendChild(corps);

  const pied = el('div', 'vig-pied');
  if (s && !s.complet) {
    const b = el('button', 'vig-btn', 'Réserver ma place');
    b.type = 'button';
    b.addEventListener('click', () => choisir(s, c));
    pied.appendChild(b);
  } else if (s && s.complet) {
    const b = el('button', 'vig-btn', 'Séance complète');
    b.type = 'button';
    b.disabled = true;
    pied.appendChild(b);
  } else {
    pied.appendChild(el('p', 'vig-note', 'Prochaine date bientôt annoncée'));
  }
  carte.appendChild(pied);
  return carte;
}

function afficher() {
  zone.textContent = '';
  const visibles = cartes.filter(c => filtreActif === 'tous' || c.niveaux.includes(filtreActif));
  if (visibles.length === 0) {
    zone.appendChild(el('p', 'aucune-seance', 'Aucun atelier pour ce niveau pour le moment.'));
    return;
  }
  visibles.forEach(c => zone.appendChild(vignette(c)));
}

function construireFiltres() {
  zoneFiltres.textContent = '';
  const presents = NIVEAUX.filter(n => cartes.some(c => c.niveaux.includes(n)));
  ['tous'].concat(presents).forEach(n => {
    const b = el('button', 'filtre', n === 'tous' ? 'Tous' : n);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(n === filtreActif));
    b.addEventListener('click', () => {
      filtreActif = n;
      zoneFiltres.querySelectorAll('.filtre').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      afficher();
    });
    zoneFiltres.appendChild(b);
  });
}

// ── Choix d'une séance : le formulaire en reprend le récapitulatif ──
function choisir(s, c) {
  champSeance.value = s.id;
  niveauxDeLaSeance = c.niveaux;
  choisie.textContent = '';
  choisie.classList.add('is-choisie');
  choisie.appendChild(el('strong', null, c.titre));
  const d = new Date(s.date_debut);
  choisie.appendChild(document.createTextNode(
    fmt({ weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(d) +
    ' · ' + prix(s)));
  const select = form.niveau;
  Array.from(select.options).forEach(o => {
    o.hidden = o.disabled = !!(o.value && !niveauxDeLaSeance.includes(o.value));
  });
  if (select.selectedOptions[0] && select.selectedOptions[0].disabled) select.value = '';
  btn.disabled = false;
  msg.className = 'msg';
  document.getElementById('inscription').scrollIntoView({ behavior: 'smooth' });
}

async function charger() {
  const { ok, data } = await appeler({ action: 'lister' });
  zone.textContent = '';
  if (!ok || !data.ateliers) {
    zone.appendChild(el('p', 'aucune-seance', 'Impossible de charger les ateliers pour le moment. Réessaie dans quelques instants.'));
    return;
  }
  cartes = composer(data);
  construireFiltres();
  afficher();
}

form.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  msg.className = 'msg';
  if (!champSeance.value) return afficherMessage('Choisis d\'abord une séance dans la liste.', true);

  btn.disabled = true;
  btn.textContent = 'Envoi…';
  const { ok, data } = await appeler({
    action: 'inscrire',
    evenement_id: Number(champSeance.value),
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
  const texte = document.getElementById('successText');
  if (data.lien_paiement) {
    // Les 10 € se règlent tout de suite : la place est confirmée au paiement.
    texte.textContent = 'Ton inscription est enregistrée. Nous t\'envoyons vers le paiement pour confirmer ta place…';
    const lien = el('a', 'form-submit', 'Payer ma place');
    lien.href = data.lien_paiement;
    lien.style.display = 'block';
    lien.style.textAlign = 'center';
    lien.style.textDecoration = 'none';
    lien.style.marginTop = '14px';
    texte.parentNode.appendChild(lien);
    setTimeout(() => { window.location.href = data.lien_paiement; }, 1500);
  } else {
    texte.textContent = data.courriel_envoye
      ? 'Nous te confirmons ta place par e-mail. Un message vient de t\'être envoyé.'
      : 'Nous te confirmons ta place par e-mail très bientôt.';
  }
});

btn.disabled = true;
charger();
