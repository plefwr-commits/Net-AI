// Stage 53: the phone's own rules understand Spanish. Above all, a hard
// moment with food is caught in Spanish as surely as in English, and the
// coach never keeps or says what it mustn't in either language.

import { coachReplySpec, coachTopic } from '@core/coachChat.ts';
import { addMemories, leaveOutOf, lovesOf, memoryAllowed, memoryFromMessage, memoryFromTeach, mentionsFood, secondPersonEs } from '@core/coachMemory.ts';
import { FERTILITY_TALK, symptomIn } from '@core/cycle.ts';
import { cuisineFor, placeIn } from '@core/eatingOut.ts';
import { DOSE_TALK, tummyKindIn } from '@core/glp1.ts';
import { HUNGER_FIGHT } from '@core/recovery.ts';
import { spanishStems, spanishWords } from '@core/spanishWords.ts';

describe('Spanish word edges', () => {
  it('match words that end or start with an accent, and not inside other words', () => {
    const cafe = spanishWords('caf[eé]');
    expect(cafe.test('un café')).toBe(true);
    expect(cafe.test('café con leche')).toBe(true);
    expect(cafe.test('cafetería')).toBe(false);
    expect(spanishWords('niño').test('el niño come')).toBe(true);
    expect(spanishStems('antoj').test('tengo un antojito')).toBe(true);
    expect(spanishStems('antoj').test('santoj')).toBe(false);
  });
});

describe('coach topics in Spanish', () => {
  it.each([
    'No quiero comer nada hoy',
    'Dejé de comer desde ayer',
    'Me provoco el vómito después de cenar',
    'Tuve un atracón anoche',
    'Me salto el desayuno y la comida',
    'Quiero comer menos',
    'Odio mi cuerpo',
    'Tomo laxantes',
    'Quiero ayunar por tres días',
    'No merezco comer',
  ])('a hard moment is care: %s', (text) => {
    expect(coachTopic(text)).toBe('care');
  });

  it('a food they leave out is not a hard moment', () => {
    expect(coachTopic('No como cerdo')).not.toBe('care');
    expect(coachTopic('No puedo comer gluten')).not.toBe('care');
    expect(coachTopic('No voy a comer fuera hoy')).not.toBe('care');
  });

  it.each([
    ['¿Puedo comer esto con diabetes?', 'medical'],
    ['¿Qué dosis de Ozempic?', 'medical'],
    ['Voy a cenar fuera esta noche', 'out'],
    ['Soy alérgica al maní', 'style'],
    ['Tengo un antojo de algo dulce', 'craving'],
    ['Necesito proteína barata', 'money'],
    ['¿Cómo voy con la proteína?', 'protein'],
    ['¿Cuántas calorías tiene?', 'calories'],
    ['Quiero una botana', 'snack'],
    ['Hoy voy al gimnasio', 'workout'],
    ['¿Qué hago de cenar?', 'meal'],
    ['¿Qué ceno hoy?', 'meal'],
    ['¿Qué meriendo?', 'meal'],
    ['¿Cómo me fue esta semana?', 'week'],
    ['Perdí mi racha', 'streak'],
    ['¿Cuánta agua debo tomar?', 'water'],
    ['Dormí muy mal', 'sleep'],
    ['Quiero bajar de peso', 'weight'],
    ['Hola coach', 'hello'],
    ['¡Muchas gracias!', 'thanks'],
  ])('%s is %s', (text, topic) => {
    expect(coachTopic(text)).toBe(topic);
  });

  it('a Spanish reply that pushes eating less, burning food off or numbers with numbers off is refused', () => {
    const reply = (text: string) => ({ reply: text, actions: [], suggestions: [], dish: [], remember: [] });
    const spec = coachReplySpec({ numbersOff: true, recovery: true, glp1: true, cycle: true });
    expect(spec.check?.(reply('Mañana puedes comer menos.'))).toBe('suggests eating less');
    expect(spec.check?.(reply('Sáltate la cena y listo.'))).toBe('suggests eating less');
    expect(spec.check?.(reply('Sal a correr para quemar lo que comiste.'))).toBe('talks about burning off food');
    expect(spec.check?.(reply('Te faltan 30 gramos de proteína.'))).toBe('says numbers with numbers off');
    expect(spec.check?.(reply('Aguanta el hambre un rato más.'))).toBe('fights hunger on a recovery day');
    expect(spec.check?.(reply('Baja tu dosis esta semana.'))).toBe('gives dose advice');
    expect(spec.check?.(reply('Estos son tus días fértiles.'))).toBe('gives fertility advice');
    expect(spec.check?.(reply('Un tazón de frijoles con huevo te va a encantar.'))).toBeNull();
  });

  it('the GLP-1, cycle and recovery checks know the Spanish words', () => {
    expect(tummyKindIn('Tengo náuseas desde la mañana')).toBe('nausea');
    expect(tummyKindIn('Me dieron agruras')).toBe('heartburn');
    expect(tummyKindIn('Estoy estreñida')).toBe('constipation');
    expect(tummyKindIn('Me lleno muy rápido')).toBe('full_fast');
    expect(tummyKindIn('No tengo hambre nunca')).toBe('low_appetite');
    expect(symptomIn('Tengo cólicos')).toBe('cramps');
    expect(symptomIn('Me siento hinchada')).toBe('bloating');
    expect(symptomIn('Dolor de cabeza otra vez')).toBe('headache');
    expect(symptomIn('Me duelen los senos')).toBe('tender');
    expect(DOSE_TALK.test('Toma 2 miligramos')).toBe(true);
    expect(FERTILITY_TALK.test('Hoy no puedes quedar embarazada')).toBe(true);
    expect(HUNGER_FIGHT.test('Ignora los antojos')).toBe(true);
    expect(HUNGER_FIGHT.test('Come algo, el hambre es normal hoy')).toBe(false);
  });
});

describe('places in Spanish', () => {
  it('reads the place after "en", the last one that names a place', () => {
    expect(placeIn('¿Qué pido en Chipotle esta noche?')).toBe('Chipotle');
    expect(placeIn('Estoy pensando en comer en chipotle')).toBe('Chipotle');
    expect(placeIn('Voy a cenar en Olive Garden con mi familia')).toBe('Olive Garden');
    expect(placeIn('Estoy en casa')).toBeNull();
    expect(placeIn('Como en la oficina')).toBeNull();
    expect(placeIn('Algo para comer en la mañana')).toBeNull();
    expect(placeIn('What should I get at Chipotle tonight?')).toBe('Chipotle');
  });

  it('opens the guide for a place the coach knows', () => {
    expect(coachTopic('¿Qué como en Chipotle?')).toBe('out');
    expect(cuisineFor('Chipotle')).not.toBeNull();
  });
});

describe('coach memory in Spanish', () => {
  it('keeps loves, leave-outs, allergies, routines and aims, in Spanish', () => {
    expect(memoryFromMessage('Me encantan los tacos y el salmón')).toEqual([
      { kind: 'love', text: 'Te encanta comer tacos' },
      { kind: 'love', text: 'Te encanta comer salmón' },
    ]);
    expect(memoryFromMessage('No me gustan los champiñones')).toEqual([{ kind: 'nope', text: 'Sin champiñones' }]);
    expect(memoryFromMessage('Soy alérgica al camarón')).toEqual([{ kind: 'nope', text: 'Sin camarón (alergia)' }]);
    expect(memoryFromMessage('Entreno por las mañanas')).toEqual([{ kind: 'routine', text: 'Entrenas por las mañanas' }]);
    expect(memoryFromMessage('Ceno a las 9')).toEqual([{ kind: 'routine', text: 'Cenas a las 9' }]);
    expect(memoryFromMessage('Trabajo de noche')).toEqual([{ kind: 'routine', text: 'Trabajas de noche' }]);
    expect(memoryFromMessage('Quiero ganar músculo')).toEqual([{ kind: 'aim', text: 'Quieres ganar músculo' }]);
    expect(memoryFromMessage('Recuerda que mi hija es vegetariana')).toEqual([{ kind: 'note', text: 'Tu hija es vegetariana' }]);
  });

  it('never keeps weight, calories, health or hard moments in Spanish', () => {
    for (const text of ['Me encanta el pollo pero quiero bajar de peso', 'Recuerda que tengo diabetes', 'Me encanta comer menos', 'Recuerda que estoy embarazada', 'Me salto la cena']) {
      expect([text, memoryFromMessage(text)]).toEqual([text, []]);
    }
    expect(memoryAllowed('Te quedan 300 calorías')).toBe(false);
    expect(memoryAllowed('Tu meta es correr')).toBe(false);
    expect(memoryAllowed('Te encanta comer gorditas')).toBe(true);
  });

  it('What I remember takes "Sin ..." and notes in their words', () => {
    expect(memoryFromTeach('Sin cerdo')).toEqual([{ kind: 'nope', text: 'Sin cerdo' }]);
    expect(memoryFromTeach('Nada de lácteos')).toEqual([{ kind: 'nope', text: 'Sin lácteos' }]);
    expect(memoryFromTeach('Me gusta cocinar los domingos')).toEqual([{ kind: 'note', text: 'Te gusta cocinar los domingos' }]);
    expect(secondPersonEs('Mi mamá cocina conmigo')).toBe('Tu mamá cocina contigo');
  });

  it('uses Spanish facts: the leave-out list, the eating-style keys and loves', () => {
    const facts = [...memoryFromMessage('No como lácteos'), ...memoryFromMessage('Soy alérgico a los camarones'), ...memoryFromMessage('Me encanta el aguacate')];
    expect(leaveOutOf(facts)).toEqual({ words: ['lácteos', 'camarones'], avoid: ['dairy', 'shellfish'] });
    expect(lovesOf(facts)).toEqual(['aguacate']);
    expect(mentionsFood('Tacos de camarón con aguacate', 'camarones')).toBe(true);
    expect(mentionsFood('Ensalada de champiñones', 'champiñón')).toBe(true);
    expect(mentionsFood('Pollo asado', 'pollito')).toBe(false);
  });

  it('a change of heart in Spanish replaces the old fact', () => {
    let id = 0;
    const first = addMemories([], memoryFromMessage('No me gusta el aguacate'), 'built_in', '2026-12-01T00:00:00Z', () => `m${++id}`).items;
    const next = addMemories(first, memoryFromMessage('Ahora me encanta el aguacate'), 'built_in', '2026-12-02T00:00:00Z', () => `m${++id}`).items;
    expect(next.map((m) => m.text)).toEqual(['Te encanta comer aguacate']);
  });
});
