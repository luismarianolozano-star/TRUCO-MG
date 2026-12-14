const PALOS = ["espada", "basto", "oro", "copa"];
const NUMEROS =Array.of(1, 2, 3, 4, 5, 6, 7, 10, 11, 12);

// Devuelve el valor jerárquico del Truco (mayor número = gana)
function obtenerPoderTruco(numero, palo) {
  if (numero === 1 && palo === "espada") return 14;
  if (numero === 1 && palo === "basto") return 13;
  if (numero === 7 && palo === "espada") return 12;
  if (numero === 7 && palo === "oro") return 11;
  if (numero === 3) return 10;
  if (numero === 2) return 9;
  if (numero === 1) return 8; // 1 de oro y 1 de copa
  if (numero === 12) return 7;
  if (numero === 11) return 6;
  if (numero === 10) return 5;
  if (numero === 7) return 4; // 7 de basto y 7 de copa
  if (numero === 6) return 3;
  if (numero === 5) return 2;
  return 1; // 4 de cualquier palo
}

// Valor para Envido y Flor (figuras 10, 11, 12 valen 0)
function obtenerValorEnvido(numero) {
  return numero >= 10 ? 0 : numero;
}

export function crearMazo() {
  let cartas = [];

  for (const palo of PALOS) {
    for (const numero of NUMEROS) {
      cartas.push({
        id: `${numero}-${palo}`,
        numero,
        palo,
        poder: obtenerPoderTruco(numero, palo),
        valorEnvido: obtenerValorEnvido(numero)
      });
    }
  }

  // Mezcla Fisher-Yates
  for (let i = cartas.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cartas[i], cartas[j]] = [cartas[j], cartas[i]];
  }

  return {
    repartir(cantidadJugadores) {
      const manos = [];
      for (let i = 0; i < cantidadJugadores; i++) {
        manos.push(cartas.splice(0, 3));
      }
      return manos;
    }
  };
}

// Calcula si tiene Flor (3 del mismo palo) y sus puntos
export function calcularFlor(mano) {
  if (mano.length !== 3) return null;
  const mismoPalo = mano[0].palo === mano[1].palo && mano[1].palo === mano[2].palo;
  if (!mismoPalo) return null;

  return 20 + mano[0].valorEnvido + mano[1].valorEnvido + mano[2].valorEnvido;
}

// Calcula el puntaje máximo de Envido de una mano de 3 cartas
export function calcularEnvido(mano) {
  let maxPuntos = 0;

  // Revisar pares del mismo palo
  for (let i = 0; i < mano.length; i++) {
    for (let j = i + 1; j < mano.length; j++) {
      if (mano[i].palo === mano[j].palo) {
        const puntos = 20 + mano[i].valorEnvido + mano[j].valorEnvido;
        if (puntos > maxPuntos) maxPuntos = puntos;
      }
    }
  }

  // Si no hay dos del mismo palo, vale la carta más alta
  if (maxPuntos === 0) {
    maxPuntos = Math.max(...mano.map((c) => c.valorEnvido));
  }

  return maxPuntos;
}
