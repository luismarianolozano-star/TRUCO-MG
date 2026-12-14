import { dibujarNaipeHTML } from "./cartasSVG.js";
import { sonidos } from "./sonidos.js";

export function crearMesaUI({ onAccion }) {
  const $ = (id) => document.getElementById(id);
  let cartaSeleccionadaId = null;
  let ultimoTurnoId = null;
  let ultimoAvisoLeido = "";
  let ultimaFraseHablada = "";
  let cartasEnMesaPrevias = 0;

  $("btn-mazo").onclick = () => {
    if (confirm("¿Seguro que querés irte al mazo?")) {
      onAccion({ tipo: "IRSE_AL_MAZO" });
    }
  };

  $("btn-confirmar-tiro").onclick = () => {
    if (!cartaSeleccionadaId) return;
    const id = cartaSeleccionadaId;
    cartaSeleccionadaId = null;
    $("btn-confirmar-tiro").classList.add("oculto");
    onAccion({ tipo: "TIRAR_CARTA", cartaId: id });
  };

  $("btn-voz").onclick = () => {
  const mudo = sonidos.alternarSilencio();
  $("btn-voz").textContent = mudo ? "🔇 Mudo" : "🔊 Voz";
};

  $("btn-revancha").onclick = () => onAccion({ tipo: "REVANCHA" });

  function renderizar(estado, miId) {
    // 1. Nombres y puntos de cada equipo
    const yo = estado.jugadores.find((j) => j.id === miId);
    const eq1Nombres = estado.jugadores.filter((j) => j.equipo === 1).map((j) => j.nombre).join(", ");
    const eq2Nombres = estado.jugadores.filter((j) => j.equipo === 2).map((j) => j.nombre).join(", ");

    $("nombres-eq1").textContent = eq1Nombres;
    $("nombres-eq2").textContent = eq2Nombres;
    $("caja-eq1").classList.toggle("mi-equipo", yo?.equipo === 1);
    $("caja-eq2").classList.toggle("mi-equipo", yo?.equipo === 2);

    $("pts-eq1").textContent = estado.puntos[1];
    $("pts-eq2").textContent = estado.puntos[2];
    $("estado-pts-1").textContent = estado.puntos[1] >= 15 ? `BUENAS (${estado.puntos[1] - 15}/15)` : `MALAS (${estado.puntos[1]}/15)`;
    $("estado-pts-2").textContent = estado.puntos[2] >= 15 ? `BUENAS (${estado.puntos[2] - 15}/15)` : `MALAS (${estado.puntos[2]}/15)`;

    // 2. Sonidos automáticos
     if (estado.fraseVoz && estado.fraseVoz !== ultimaFraseHablada) {
    ultimaFraseHablada = estado.fraseVoz;
    sonidos.hablar(estado.fraseVoz);
 }
    if (estado.cartasEnMesa.length > cartasEnMesaPrevias) sonidos.tirarCarta();
    cartasEnMesaPrevias = estado.cartasEnMesa.length;

    if (estado.ultimoAvisoCanto && estado.ultimoAvisoCanto !== ultimoAvisoLeido) {
      ultimoAvisoLeido = estado.ultimoAvisoCanto;
      sonidos.canto();
    }

    const puedeTirarCarta = estado.turnoId === miId && !estado.bloqueadoPorCanto;
    if (puedeTirarCarta && ultimoTurnoId !== miId) {
      sonidos.tuTurno();
    }
    ultimoTurnoId = estado.turnoId;

    // 3. Guía clara de qué apretar
    const guia = $("guia-accion");
    guia.className = "guia-accion";
    if (estado.bloqueadoPorCanto && estado.botonesCanto.length > 0) {
      guia.classList.add("urgente");
      guia.textContent = "👇 ¡Te desafiaron! Elegí una respuesta abajo";
    } else if (puedeTirarCarta) {
      guia.classList.add("activo");
      guia.textContent = "🟢 TU TURNO: Tocá una carta para elegirla o cantá abajo";
    } else {
      guia.textContent = estado.mensajeEstado;
    }

    // 4. Baza, Envido, Flor y Avisos
    $("lbl-baza").textContent = `BAZA ${estado.bazaActual}`;
    $("lbl-envido").textContent = `Envido: ${estado.miEnvido}`;

    if (estado.miFlor !== null) {
      $("lbl-flor-mesa").classList.remove("oculto");
      $("lbl-flor-mesa").textContent = `Flor: ${estado.miFlor}`;
    } else {
      $("lbl-flor-mesa").classList.add("oculto");
    }

    if (estado.ultimoAvisoCanto) {
      $("aviso-canto").classList.remove("oculto");
      $("aviso-canto").textContent = estado.ultimoAvisoCanto;
    } else {
      $("aviso-canto").classList.add("oculto");
    }

         // 5. Ubicar jugadores alrededor de la mesa ovalada + sus cartas tiradas
    const miIndice = estado.jugadores.findIndex((j) => j.id === miId);
    const ordenVisual = [];
    for (let i = 0; i < estado.jugadores.length; i++) {
      ordenVisual.push(estado.jugadores[(miIndice + i) % estado.jugadores.length]);
    }

    // Coordenadas ajustadas para que el asiento + sus cartas queden dentro de la mesa
    const mapasPosiciones = {
      2: [
        { x: 50, y: 80, invertir: true },  // Vos (abajo, cartas arriba de tu foto)
        { x: 50, y: 20, invertir: false }  // Rival (arriba, cartas debajo de su foto)
      ],
      4: [
        { x: 50, y: 82, invertir: true },  // Vos (abajo)
        { x: 18, y: 50, invertir: false }, // Rival izquierda
        { x: 50, y: 18, invertir: false }, // Compañero (arriba)
        { x: 82, y: 50, invertir: false }  // Rival derecha
      ],
      6: [
        { x: 50, y: 83, invertir: true },  // Vos (abajo)
        { x: 18, y: 68, invertir: true },  // Rival abajo-izq
        { x: 18, y: 30, invertir: false }, // Compañero arriba-izq
        { x: 50, y: 17, invertir: false }, // Rival arriba
        { x: 82, y: 30, invertir: false }, // Compañero arriba-der
        { x: 82, y: 68, invertir: true }   // Rival abajo-der
      ]
    };

    const coords = mapasPosiciones[ordenVisual.length] || mapasPosiciones[2];

    // Calcular qué carta ganó en cada baza (1, 2 y 3) para iluminarla
    const ganadoresPorBaza = {};
    [1, 2, 3].forEach((bazaNum) => {
      const deBaza = estado.cartasEnMesa.filter((c) => c.baza === bazaNum);
      if (deBaza.length === estado.jugadores.length) {
        const maxP = Math.max(...deBaza.map((c) => c.carta.poder));
        const mejores = deBaza.filter((c) => c.carta.poder === maxP);
        const equipos = [...new Set(mejores.map((m) => m.equipo))];
        if (equipos.length === 1) ganadoresPorBaza[bazaNum] = maxP;
      }
    });

    $("asientos-mesa").innerHTML = ordenVisual
      .map((jug, idx) => {
        const pos = coords[idx] || { x: 50, y: 50, invertir: false };
        const esTurno = jug.id === estado.turnoId;
        const esMiEquipo = jug.equipo === yo?.equipo;
        const avatarHTML = jug.avatar?.startsWith("data:image")
          ? `<img src="${jug.avatar}" alt="${jug.nombre}" />`
          : jug.avatar || "🤠";

        const dorsos = idx === 0 ? "" : Array(jug.cartasRestantes).fill('<span class="mini-dorso"></span>').join("");

        // Todas las cartas que ESTE jugador ya tiró en la ronda (1ª, 2ª y 3ª mano)
        const misTiradas = estado.cartasEnMesa
          .filter((c) => c.playerId === jug.id)
          .map((item) => {
            const ganoEstaBaza = ganadoresPorBaza[item.baza] === item.carta.poder;
            return `
              <div class="carta-envolta ${ganoEstaBaza ? "gano-baza" : ""}">
                ${dibujarNaipeHTML(item.carta, { chica: true })}
              </div>
            `;
          })
          .join("");

        const bloquePerfil = `
          <div class="asiento-avatar">${avatarHTML}</div>
          <span class="asiento-nombre">${idx === 0 ? "Vos" : jug.nombre}</span>
          <div class="mini-cartas-mano">${dorsos}</div>
        `;

        const bloqueCartas = `<div class="cartas-del-jugador">${misTiradas}</div>`;

        // Si está abajo ("invertir: true"), las cartas van ARRIBA del avatar (hacia el centro de la mesa)
        return `
          <div class="asiento-jugador ${esTurno ? "turno-activo" : ""} ${esMiEquipo ? "mi-equipo" : ""}"
               style="left:${pos.x}%; top:${pos.y}%;">
            ${pos.invertir ? bloqueCartas + bloquePerfil : bloquePerfil + bloqueCartas}
          </div>
        `;
      })
      .join("");



    // 6. Mis cartas en mano con doble confirmación
    if (!puedeTirarCarta) cartaSeleccionadaId = null;

    const dibujarMano = () => {
      const contenedor = $("mis-cartas");
      contenedor.innerHTML = estado.misCartas
        .map((carta) =>
          dibujarNaipeHTML(carta, {
            habilitada: puedeTirarCarta,
            seleccionada: carta.id === cartaSeleccionadaId
          })
        )
        .join("");

      $("btn-confirmar-tiro").classList.toggle("oculto", !cartaSeleccionadaId || !puedeTirarCarta);

      if (puedeTirarCarta) {
        contenedor.querySelectorAll(".naipe").forEach((el) => {
          el.onclick = () => {
            const idTocado = el.dataset.id;
            if (cartaSeleccionadaId === idTocado) {
              cartaSeleccionadaId = null;
              $("btn-confirmar-tiro").classList.add("oculto");
              onAccion({ tipo: "TIRAR_CARTA", cartaId: idTocado });
            } else {
              sonidos.seleccionar();
              cartaSeleccionadaId = idTocado;
              dibujarMano();
            }
          };
        });
      }
    };

    dibujarMano();

    // 7. Botones de cantos
    const zonaCantos = $("zona-cantos");
    zonaCantos.innerHTML = estado.botonesCanto
      .map((b) => `<button class="btn-canto ${b.estilo}" data-accion="${b.accion}">${b.texto}</button>`)
      .join("");

    zonaCantos.querySelectorAll(".btn-canto").forEach((btn) => {
      btn.onclick = () => onAccion({ tipo: btn.dataset.accion });
    });

    // 8. Modal de victoria a 30 puntos
    if (estado.ganadorPartida) {
      sonidos.victoria();
      $("modal-victoria").classList.remove("oculto");
      const nombresGanadores = estado.ganadorPartida === 1 ? eq1Nombres : eq2Nombres;
      $("titulo-victoria").textContent = `¡GANÓ EQUIPO ${estado.ganadorPartida}! (${nombresGanadores})`;
      $("detalle-victoria").textContent = `Resultado final: ${estado.puntos[1]} a ${estado.puntos[2]} puntos`;
    } else {
      $("modal-victoria").classList.add("oculto");
    }
  }

  return { renderizar };
}
