import { crearLobby } from "./lobby.js";
import { crearRed } from "./red.js";
import { crearPartida } from "./partida.js";
import { crearMesaUI } from "./mesaUI.js";
import { AVATARES_BASE, procesarFotoArchivo, guardarAvatarPreset, obtenerAvatarGuardado } from "./avatares.js";


const $ = (id) => document.getElementById(id);

document.getElementById("btn-volver-portal").onclick = (e) => {
  const enJuego = document.getElementById("pantalla-inicio").classList.contains("oculto");
  if (enJuego && !confirm("¿Seguro que querés salir de la partida y volver al menú de juegos?")) {
    e.preventDefault();
  }
};

let modalidadElegida = 1;
let conFlorElegida = true;

let avatarActual = obtenerAvatarGuardado();

function renderizarAvatarHTML(avatar, grande = false) {
  const contenido = avatar.startsWith("data:image") ? `<img src="${avatar}" alt="avatar" />` : avatar;
  return `<div class="avatar-circulo ${grande ? "grande" : ""}">${contenido}</div>`;
}

function actualizarPreviewAvatar() {
  $("preview-avatar").outerHTML = renderizarAvatarHTML(avatarActual, true).replace('class="avatar-circulo', 'id="preview-avatar" class="avatar-circulo');
}

// Cargar botones rápidos de personajes
$("lista-presets").innerHTML = AVATARES_BASE
  .map((a) => `<button type="button" class="btn-preset" data-emoji="${a.emoji}">${a.emoji}</button>`)
  .join("");

$("lista-presets").querySelectorAll(".btn-preset").forEach((btn) => {
  btn.onclick = () => {
    avatarActual = guardarAvatarPreset(btn.dataset.emoji);
    actualizarPreviewAvatar();
  };
});

// Al sacar selfie o subir foto
$("input-foto").onchange = async (e) => {
  const archivo = e.target.files[0];
  if (!archivo) return;
  avatarActual = await procesarFotoArchivo(archivo);
  actualizarPreviewAvatar();
};

actualizarPreviewAvatar();


let partida = null; // Solo existe en la memoria del Anfitrión

const lobby = crearLobby();

const mesaUI = crearMesaUI({
  onAccion(accion) {
    red.enviarAccionJuego(accion);
  }
});

const red = crearRed({
  onJugadorEntra(jugador) {
    const ok = lobby.agregarJugador(jugador);
    if (ok) red.difundirLobby(lobby.obtenerEstado());
    return ok;
  },
  onJugadorSale(id) {
    lobby.quitarJugador(id);
    red.difundirLobby(lobby.obtenerEstado());
  },
  onPedidoCambioEquipo(id) {
    if (lobby.cambiarEquipo(id)) {
      red.difundirLobby(lobby.obtenerEstado());
    }
  },
  onEstadoLobby(estado) {
    renderizarLobby(estado);
  },
  onIniciarJuego() {
    $("pantalla-lobby").classList.add("oculto");
    $("pantalla-mesa").classList.remove("oculto");
  },
  onEstadoPartida(estadoPartida) {
    mesaUI.renderizar(estadoPartida, red.obtenerMiId());
  },
 onAccionJuego(playerId, accion) {
    if (partida && partida.procesarAccion(playerId, accion)) {
      red.difundirEstadoPartida(partida);
    }
  },
  onError(msg) {
    alert("Error: " + msg);
  }
});

// --- Selectores ---
configurarSelector("selector-modalidad", (val) => { modalidadElegida = Number(val); });
configurarSelector("selector-flor", (val) => { conFlorElegida = val === "true"; });

function configurarSelector(idContenedor, alCambiar) {
  const botones = $(idContenedor).querySelectorAll(".opcion");
  botones.forEach((btn) => {
    btn.onclick = () => {
      botones.forEach((b) => b.classList.remove("activa"));
      btn.classList.add("activa");
      alCambiar(btn.dataset.valor);
    };
  });
}

// --- Navegación ---
$("btn-abrir-crear").onclick = () => {
  $("menu-principal").classList.add("oculto");
  $("panel-crear").classList.remove("oculto");
};
$("btn-volver-crear").onclick = () => {
  $("panel-crear").classList.add("oculto");
  $("menu-principal").classList.remove("oculto");
};
$("btn-abrir-unir").onclick = () => {
  $("menu-principal").classList.add("oculto");
  $("panel-unir").classList.remove("oculto");
};
$("btn-volver-unir").onclick = () => {
  $("panel-unir").classList.add("oculto");
  $("menu-principal").classList.remove("oculto");
};

// --- Crear / Unirse ---
$("btn-confirmar-crear").onclick = async () => {
  const nombre = $("input-nombre").value.trim();
  if (!nombre) return alert("Escribí tu nombre primero");

  const btn = $("btn-confirmar-crear");
  btn.disabled = true;
  btn.textContent = "Creando...";

  try {
    lobby.configurar({ modalidad: modalidadElegida, conFlor: conFlorElegida });
    const codigo = await red.crearSala(nombre,avatarActual);
    $("pantalla-inicio").classList.add("oculto");
    $("pantalla-lobby").classList.remove("oculto");
    $("lbl-codigo").textContent = codigo;
  } catch (err) {
    alert("Error al crear sala: " + err.message);
    btn.disabled = false;
    btn.textContent = "Abrir Sala";
  }
};

$("btn-conectar").onclick = async () => {
  const nombre = $("input-nombre").value.trim();
  const codigo = $("input-codigo").value.trim();
  if (!nombre || codigo.length < 4) return alert("Completá tu nombre y el código");

  const btn = $("btn-conectar");
  btn.disabled = true;
  btn.textContent = "Conectando...";

  try {
    const codigoOk = await red.unirseASala(nombre,avatarActual, codigo);
    $("pantalla-inicio").classList.add("oculto");
    $("pantalla-lobby").classList.remove("oculto");
    $("lbl-codigo").textContent = codigoOk;
  } catch (err) {
    btn.disabled = false;
    btn.textContent = "Entrar";
  }
};

$("btn-cambiar-equipo").onclick = () => red.pedirCambioEquipo();

$("btn-empezar").onclick = () => {
  const estadoLobby = lobby.obtenerEstado();
  partida = crearPartida({
    jugadoresLobby: estadoLobby.jugadores,
    conFlor: estadoLobby.conFlor
  });

  red.difundirInicioJuego();
  red.difundirEstadoPartida(partida);
};

function renderizarLobby(estado) {
  $("lbl-modalidad").textContent = `${estado.modalidad} vs ${estado.modalidad}`;
  $("lbl-flor").textContent = estado.conFlor ? "Con Flor" : "Sin Flor";

  const miId = red.obtenerMiId();
  const pintarJugador = (j) => `
    <li>
      ${renderizarAvatarHTML(j.avatar)}
      <span>${j.nombre}${j.id === miId ? " (Vos)" : ""}</span>
    </li>`;
    
  $("lista-equipo-1").innerHTML = estado.jugadores
    .filter((j) => j.equipo === 1)
    .map(pintarJugador)
    .join("");

  $("lista-equipo-2").innerHTML = estado.jugadores
    .filter((j) => j.equipo === 2)
    .map(pintarJugador)
    .join("");

  if (red.soyHost()) {
    const btn = $("btn-empezar");
    btn.classList.remove("oculto");
    btn.disabled = !estado.completo;
    btn.textContent = estado.completo
      ? "¡Empezar Partida!"
      : `Esperando jugadores (${estado.jugadores.length}/${estado.modalidad * 2})...`;
  }
}
