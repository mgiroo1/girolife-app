// "Veredicto del Dictador": mensaje directo generado por reglas sobre los datos actuales.
// period: 'day' | 'week' | 'month'
import { fmt1 } from './mood.js';

const WHEN = { day: 'hoy', week: 'esta semana', month: 'este mes' };

const EXCUSE_LINES = {
  Pereza: (p) =>
    `Tu excusa favorita es la pereza (${p}%). La pereza no es un motivo, es una decisión. Y la estás tomando tú.`,
  Imprevisto: (p) =>
    `Los imprevistos explican el ${p}% de tus fallos. Existen, sí, pero tu plan no deja margen: planifica con holgura.`,
  'Me faltó tiempo': (p) =>
    `Te falta tiempo (${p}% de tus fallos) porque planificas más de lo que cabe. Menos tareas, más reales.`,
  'Se me olvidó': (p) =>
    `Se te olvida (${p}% de tus fallos). Para eso existen las notificaciones y el calendario. Úsalos.`,
};

export function buildVerdict(s, period = 'week', habits = null, mood = null) {
  const when = WHEN[period] || WHEN.week;
  const parts = [];
  let tone = 'neutral';
  let title;

  if (s.discipline === null) {
    title = 'Sin datos, sin excusas';
    parts.push(`Todavía no hay nada que juzgar ${when}. Planifica y cumple. Cuando haya datos, te pediré cuentas.`);
  } else if (s.discipline > 80) {
    tone = 'good';
    title = 'Aceptable. No te relajes.';
    parts.push(
      `${s.discipline}% de cumplimiento ${when}. Bien. Pero un buen resultado solo es el listón de lo siguiente: mantén la racha o se acabó el trato.`,
    );
  } else if (s.discipline >= 50) {
    tone = 'warn';
    title = 'Mediocre';
    parts.push(
      `${s.discipline}% ${when}. Cumples más o menos la mitad y te quedas tan tranquilo. Eso no me vale. Quiero más del 80%.`,
    );
  } else {
    tone = 'bad';
    title = 'Inaceptable';
    parts.push(
      `${s.discipline}% ${when}. Eso no es disciplina, es decoración. Se acabaron las contemplaciones: o cumples, o dejas de planificar por postureo.`,
    );
  }

  if (s.enquistadas.length) {
    const t = s.enquistadas[0];
    const extra = s.enquistadas.length > 1 ? ` (y ${s.enquistadas.length - 1} más)` : '';
    parts.push(
      `Llevas ${t.postponedCount} veces aplazando «${t.title}»${extra}. O la haces hoy, o la borras y admites que no te importa.`,
    );
    if (tone === 'good') tone = 'warn';
  }

  if (s.topExcuse && s.topExcuse.count >= 2) {
    parts.push(EXCUSE_LINES[s.topExcuse.reason](s.topExcuse.pct));
  }

  if (s.overdue > 0) {
    parts.push(`Tienes ${s.overdue} tarea(s) vencida(s) esperando tu respuesta. Contesta al check-in. Ya.`);
  }

  if (s.staleInbox > 0) {
    parts.push(`${s.staleInbox} nota(s) pudriéndose en el Inbox más de 24 h. Clasifícalas o bórralas.`);
  }

  // Hábitos: bronca por rachas rotas, felicitación a partir de 7 días seguidos
  if (habits && habits.count) {
    if (habits.broken.length) {
      const names = habits.broken
        .slice(0, 3)
        .map((b) => `«${b.name}»${b.missed > 1 ? ` (${b.missed} días)` : ''}`)
        .join(', ');
      parts.push(
        `Has roto ${habits.broken.length === 1 ? 'un hábito' : `${habits.broken.length} hábitos`} esta semana: ${names}. Una racha rota no se llora, se retoma hoy.`,
      );
      if (tone === 'good') tone = 'warn';
    }
    if (habits.streaks7.length) {
      const top = [...habits.streaks7].sort((a, b) => b.streak - a.streak)[0];
      parts.push(
        `«${top.name}» lleva ${top.streak} días seguidos. Eso sí es disciplina. No lo estropees ahora.`,
      );
    }
  }

  // Ánimo y energía: media semanal y cruce con hábitos incumplidos
  if (mood && mood.week.n >= 2) {
    const { energy, mood: animo, prevEnergy } = mood.week;
    if (energy != null && energy <= 2.5) {
      parts.push(
        `Tu energía media esta semana es ${fmt1(energy)}/5. Un dictador no gobierna con la batería a medias: duerme, come y muévete como si importara.`,
      );
      if (tone === 'good') tone = 'warn';
    } else if (energy != null && animo != null && energy >= 4 && animo >= 4) {
      parts.push(`Ánimo ${fmt1(animo)} y energía ${fmt1(energy)} de media. Con esa batería no hay excusa que valga.`);
    }
    if (energy != null && prevEnergy != null && prevEnergy - energy >= 1) {
      parts.push(`Tu energía ha caído ${fmt1(prevEnergy - energy)} puntos respecto a la semana pasada. Averigua por qué antes de que se note en lo demás.`);
    }
  }
  if (mood && mood.insights.length) {
    const i = mood.insights[0];
    const m = i.metric === 'energy' ? 'energía' : 'ánimo';
    parts.push(
      `Tu ${m} baja ${fmt1(i.gap)} puntos los días que incumples «${i.habit}» (${fmt1(i.withoutAvg)} frente a ${fmt1(i.withAvg)}). Ahí tienes la causa: arregla eso primero.`,
    );
    if (tone === 'good') tone = 'warn';
  }

  const moodFace = tone === 'good' ? 'pleased' : tone === 'neutral' ? 'neutral' : 'angry';
  return { tone, title, message: parts.join(' '), mood: moodFace };
}
