import { crearMazo, calcularEnvido, calcularFlor } from "./mazo.js";
import { crearGestorCantos } from "./cantos.js";

export function crearPartida({ jugadoresLobby, conFlor }) {
  // Ordenar jugadores intercalando equipos: Eq1, Eq2, Eq1, Eq2...
  const eq1 = jugadoresLobby.filter((j) => j.equipo === 1);
  const eq2 = jugadoresLobby.filter((j) => j.equipo === 2);
  const ordenMesa = [];
  for (let i = 0; i < eq1.length; i++) {
    ordenMesa.push(eq1[i], eq2[i]);
  }

  const cantos = crearGestorCantos();

  const estado = {
    conFlor,
    puntosMax: 30,
    puntos: { 1: 0, 2: 0 },
    jugadores: ordenMesa,
    indiceMano: 0,
    turnoActual: 0,
    manosPrivadas: new Map(),
    manosIniciales: new Map(), // Para calcular Envido/Flor aunque ya haya tirado cartas
    cartasEnMesa: [],
    bazaActual: 1,
    ganadoresBazas: [],
    valorTruco: 1,
    mensajeEstado: "",
    ultimoAvisoCanto: "",
    fraseVoz: ""
  };

  
    function repartirNuevaRonda() {
    const mazo = crearMazo();
    const repartidas = mazo.repartir(estado.jugadores.length);

    estado.manosPrivadas.clear();
    estado.manosIniciales.clear();
    estado.jugadores.forEach((j, idx) => {
      estado.manosPrivadas.set(j.id, [...repartidas[idx]]);
      estado.manosIniciales.set(j.id, [...repartidas[idx]]);
    });

    cantos.reiniciarRonda();
    estado.cartasEnMesa = [];
    estado.bazaActual = 1;
    estado.ganadoresBazas = [];
    estado.valorTruco = 1;
    estado.turnoActual = estado.indiceMano;
    estado.mensajeEstado = `Es el turno de ${estado.jugadores[estado.turnoActual].nombre}`;
  }


   function jugarCarta(playerId, cartaId) {
    const jugadorTurno = estado.jugadores[estado.turnoActual];
    if (jugadorTurno.id !== playerId) return false;

    const mano = estado.manosPrivadas.get(playerId);
    const idxCarta = mano.findIndex((c) => c.id === cartaId);
    if (idxCarta === -1) return false;

    estado.fraseVoz = ""; // <-- Evita que repita el canto anterior al tirar carta
    const [cartaJugada] = mano.splice(idxCarta, 1);
    estado.cartasEnMesa.push({
      playerId,
      nombre: jugadorTurno.nombre,
      equipo: jugadorTurno.equipo,
      carta: cartaJugada,
      baza: estado.bazaActual
    });

    avanzarTurnoOBaza();
    return true;
  }


  function avanzarTurnoOBaza() {
    const cartasDeEstaBaza = estado.cartasEnMesa.filter((c) => c.baza === estado.bazaActual);

    // Si todavía faltan jugadores por tirar en esta baza
    if (cartasDeEstaBaza.length < estado.jugadores.length) {
      estado.turnoActual = (estado.turnoActual + 1) % estado.jugadores.length;
      estado.mensajeEstado = `Turno de ${estado.jugadores[estado.turnoActual].nombre}`;
      return;
    }

    // Evaluar ganador de la baza completada
    const maxPoder = Math.max(...cartasDeEstaBaza.map((c) => c.carta.poder));
    const mejores = cartasDeEstaBaza.filter((c) => c.carta.poder === maxPoder);
    const equiposMejores = [...new Set(mejores.map((m) => m.equipo))];

    let ganadorBaza = "EMPATE";
    if (equiposMejores.length === 1) {
      ganadorBaza = equiposMejores[0];
    }
    estado.ganadoresBazas.push(ganadorBaza);

    // Verificar si ya se definió la ronda
    const ganadorRonda = evaluarGanadorRonda();
    if (ganadorRonda) {
      const ptsGanados = cantos.estado.trucoNivel;
      const nombresGanadores = estado.jugadores.filter((j) => j.equipo === ganadorRonda).map((j) => j.nombre).join(" y ");
      estado.ultimoAvisoCanto = `Ronda para Equipo ${ganadorRonda} (+${ptsGanados} pts)`;
      estado.fraseVoz = `${ptsGanados} ${ptsGanados === 1 ? "punto" : "puntos"} para ${nombresGanadores}`;
      
      estado.puntos[ganadorRonda] += estado.valorTruco;
      estado.indiceMano = (estado.indiceMano + 1) % estado.jugadores.length;

      if (estado.puntos[ganadorRonda] >= estado.puntosMax) {
        estado.mensajeEstado = `¡Ganó el Equipo ${ganadorRonda} la partida!`;
        return;
      }

      repartirNuevaRonda();
      return;
    }

    // Pasar a la siguiente baza (arranca el que ganó la baza anterior, o el mano si empataron)
    estado.bazaActual++;
    if (ganadorBaza === "EMPATE") {
      estado.turnoActual = estado.indiceMano;
    } else {
      const primerGanador = mejores[0].playerId;
      estado.turnoActual = estado.jugadores.findIndex((j) => j.id === primerGanador);
    }
    estado.mensajeEstado = `Baza ${estado.bazaActual}: turno de ${estado.jugadores[estado.turnoActual].nombre}`;
  }

  function evaluarGanadorRonda() {
    const [b1, b2, b3] = estado.ganadoresBazas;
    if (!b2) return null;

    if (b1 !== "EMPATE" && b2 === b1) return b1;
    if (b1 === "EMPATE" && b2 !== "EMPATE") return b2;
    if (b1 !== "EMPATE" && b2 === "EMPATE") return b1;
    if (!b3) return null;

    if (b3 !== "EMPATE") return b3;
    // Triple empate: gana el equipo del jugador "mano"
    return estado.jugadores[estado.indiceMano].equipo;
  }

  function irseAlMazo(playerId) {
    const jugador = estado.jugadores.find((j) => j.id === playerId);
    if (!jugador) return false;
    const equipoRival = jugador.equipo === 1 ? 2 : 1;
    estado.puntos[equipoRival] += estado.valorTruco;
    estado.indiceMano = (estado.indiceMano + 1) % estado.jugadores.length;
    repartirNuevaRonda();
    return true;
  }

  function sumarPuntos(equipo, cantidad) {
    estado.puntos[equipo] = Math.min(estado.puntosMax, estado.puntos[equipo] + cantidad);
    if (estado.puntos[equipo] >= estado.puntosMax) {
      estado.mensajeEstado = `🏆 ¡GANÓ EL EQUIPO ${equipo}!`;
      return true;
    }
    return false;
  }

  function resolverEnvido(puntosEnJuego) {
    let mejor = -1;
    let ganador = null;
    const detalle = [];

    for (let i = 0; i < estado.jugadores.length; i++) {
      const idx = (estado.indiceMano + i) % estado.jugadores.length;
      const jug = estado.jugadores[idx];
      const pts = calcularEnvido(estado.manosIniciales.get(jug.id));
      detalle.push(`${jug.nombre}: ${pts}`);
      if (pts > mejor) {
        mejor = pts;
        ganador = jug;
      }
    }

    const nombresGanadores = estado.jugadores.filter((j) => j.equipo === ganador.equipo).map((j) => j.nombre).join(" y ");
    estado.ultimoAvisoCanto = `Tanto (${detalle.join(" | ")}) -> Ganó ${ganador.nombre} (+${puntosEnJuego} pts)`;
    estado.fraseVoz = `${detalle.join(", ")}. Ganó ${ganador.nombre} con ${mejor}. ${puntosEnJuego} puntos para ${nombresGanadores}`;

    sumarPuntos(ganador.equipo, puntosEnJuego);
    estado.mensajeEstado = `Turno de ${estado.jugadores[estado.turnoActual].nombre}`;
  }

  function procesarAccion(playerId, accion) {
    const jugador = estado.jugadores.find((j) => j.id === playerId);
    if (!jugador) return false;

    if (accion.tipo === "TIRAR_CARTA") {
      if (cantos.estado.desafioActivo) return false;
      return jugarCarta(playerId, accion.cartaId);
    }

    if (accion.tipo === "IRSE_AL_MAZO") {
      return irseAlMazo(playerId);
    }

     if (accion.tipo === "REVANCHA") {
      estado.puntos = { 1: 0, 2: 0 };
      estado.ultimoAvisoCanto = "¡Nueva partida a 30 puntos!";
      repartirNuevaRonda();
      return true;
    }

        if (accion.tipo === "CANTAR_FLOR") {
      const ptsFlor = calcularFlor(estado.manosIniciales.get(playerId));
      if (!ptsFlor || cantos.estado.florYaJugada) return false;
      cantos.estado.desafioActivo = null; // Anula cualquier Envido que estuviera pendiente
      cantos.estado.florYaJugada = true;
      cantos.estado.envidoYaJugado = true;
      estado.ultimoAvisoCanto = `🌺 ${jugador.nombre} cantó ¡FLOR! (${ptsFlor} pts) -> +3 pts Eq. ${jugador.equipo}`;
      estado.fraseVoz = `¡Flor! ${ptsFlor} puntos. Tres puntos para ${jugador.nombre}`;
      estado.mensajeEstado = `Turno de ${estado.jugadores[estado.turnoActual].nombre}`;
      sumarPuntos(jugador.equipo, 3);
      return true;
    }


    if (accion.tipo.startsWith("CANTAR_")) {
      const aviso = cantos.registrarCanto(jugador, accion.tipo, estado.puntos[1], estado.puntos[2]);
      if (!aviso) return false;
      estado.ultimoAvisoCanto = aviso;
      estado.fraseVoz = `¡${cantos.estado.desafioActivo.nombreCanto}!`;
      estado.mensajeEstado = `Esperando respuesta al ${cantos.estado.desafioActivo.nombreCanto}...`;

      return true;
    }

        if (accion.tipo === "QUIERO" || accion.tipo === "NO_QUIERO") {
      const desafio = cantos.estado.desafioActivo;
      if (!desafio || jugador.equipo === desafio.equipoCantor) return false;
      cantos.estado.desafioActivo = null;

      const nombresGanadores = estado.jugadores
        .filter((j) => j.equipo === desafio.equipoCantor)
        .map((j) => j.nombre)
        .join(" y ");

      if (accion.tipo === "NO_QUIERO") {
        estado.ultimoAvisoCanto = `${jugador.nombre} dijo NO QUIERO (+${desafio.puntosNoQuiero} pts Eq. ${desafio.equipoCantor})`;
        estado.fraseVoz = `No quiero. ${desafio.puntosNoQuiero} ${desafio.puntosNoQuiero === 1 ? "punto" : "puntos"} para ${nombresGanadores}`;

        if (desafio.tipo === "TRUCO") {
          if (!sumarPuntos(desafio.equipoCantor, desafio.puntosNoQuiero)) {
            estado.indiceMano = (estado.indiceMano + 1) % estado.jugadores.length;
            repartirNuevaRonda();
          }
        } else {
          cantos.estado.envidoYaJugado = true;
          sumarPuntos(desafio.equipoCantor, desafio.puntosNoQuiero);
          estado.mensajeEstado = `Turno de ${estado.jugadores[estado.turnoActual].nombre}`;
        }
        return true;
      }

      if (desafio.tipo === "TRUCO") {
        cantos.estado.trucoNivel = desafio.nivel;
        cantos.estado.equipoTieneQuieroTruco = jugador.equipo;
        estado.valorTruco = desafio.nivel;
        estado.ultimoAvisoCanto = `${jugador.nombre} dijo ¡QUIERO! (${desafio.nombreCanto} por ${desafio.nivel} pts)`;
        estado.fraseVoz = `¡Quiero!`;
        estado.mensajeEstado = `Turno de ${estado.jugadores[estado.turnoActual].nombre}`;
        return true;
      }

      if (desafio.tipo === "ENVIDO") {
        cantos.estado.envidoYaJugado = true;
        resolverEnvido(desafio.puntosEnJuego);
        return true;
      }
    }

    return false;
  }


  // Genera el paquete personalizado para UN jugador (solo ve sus propias cartas)
   function obtenerEstadoParaJugador(playerId) {
    const jugador = estado.jugadores.find((j) => j.id === playerId);
    const misCartas = estado.manosPrivadas.get(playerId) || [];
    const manoIni = estado.manosIniciales.get(playerId) || [];
    const esSuTurno = estado.jugadores[estado.turnoActual]?.id === playerId;
    const miFlor = estado.conFlor ? calcularFlor(manoIni) : null;

    const botonesCanto = cantos.obtenerOpcionesParaJugador({
      jugador,
      esSuTurno,
      bazaActual: estado.bazaActual,
      conFlor: estado.conFlor,
      tieneFlor: miFlor !== null,
      puntosEq1: estado.puntos[1],
      puntosEq2: estado.puntos[2]
    });

      const ganadorPartida = estado.puntos[1] >= 30 ? 1 : estado.puntos[2] >= 30 ? 2 : null;

    return {
      puntos: { ...estado.puntos },
      jugadores: estado.jugadores.map((j) => ({
        id: j.id,
        nombre: j.nombre,
        avatar: j.avatar,
        equipo: j.equipo,
        cartasRestantes: (estado.manosPrivadas.get(j.id) || []).length
      })),
      ganadorPartida,
      turnoId: estado.jugadores[estado.turnoActual]?.id,
      bloqueadoPorCanto: cantos.estado.desafioActivo !== null,
      misCartas,
      miEnvido: calcularEnvido(manoIni),
      miFlor,
      cartasEnMesa: estado.cartasEnMesa,
      bazaActual: estado.bazaActual,
      mensajeEstado: estado.mensajeEstado,
      ultimoAvisoCanto: estado.ultimoAvisoCanto,
      fraseVoz: estado.fraseVoz ? `${estado.fraseVoz} #${Date.now()}` : "",
      botonesCanto
    };
  }

  

  repartirNuevaRonda();

  return {
    procesarAccion: procesarAccion,
    obtenerEstadoParaJugador: obtenerEstadoParaJugador
  };
}