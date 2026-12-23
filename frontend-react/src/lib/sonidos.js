let audio = null;

/** El timbre de la micro: dos notas cortas que se apagan solas. */
export function tocarTimbre() {
  try {
    audio ??= new AudioContext();
    const inicio = audio.currentTime;
    [[1318, 0], [1046, 0.16]].forEach(([frecuencia, espera]) => {
      const nota = audio.createOscillator();
      const volumen = audio.createGain();
      nota.type = 'triangle';
      nota.frequency.value = frecuencia;
      volumen.gain.setValueAtTime(0.0001, inicio + espera);
      volumen.gain.exponentialRampToValueAtTime(0.16, inicio + espera + 0.015);
      volumen.gain.exponentialRampToValueAtTime(0.0001, inicio + espera + 0.7);
      nota.connect(volumen).connect(audio.destination);
      nota.start(inicio + espera);
      nota.stop(inicio + espera + 0.75);
    });
  } catch {
    // Sin audio disponible, el timbre solo se ve.
  }
}
