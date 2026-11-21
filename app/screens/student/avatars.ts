// The pictures a profile can use (UI-3, ADR-0038): people drawings and simple shapes, each with the words a screen reader says.
const SHAPES = ['avatar_sun', 'avatar_tree', 'avatar_bird', 'avatar_lotus', 'avatar_star', 'avatar_kite'];
/** The people avatars (UI-3, ADR-0038), each with the words a screen reader says for it. */
const PEOPLE: Record<string, string> = {
  nt_asha: 'Person with a dark hoodie',
  nt_ravi: 'Person with sunglasses and a patterned shirt',
  nt_meena: 'Person with long hair and raised hands',
  nt_kiran: 'Person with sunglasses and a jacket',
  nt_anjali: 'Person with glasses and a patterned shirt',
  nt_gopal: 'Person with round glasses and a hooded top',
  nt_suresh: 'Person in a cap',
  nt_divya: 'Person with a bow in their hair',
  nt_anil: 'Person with hair in two buns',
  nt_padma: 'Person with two buns and sunglasses',
  nt_teja: 'Person with a beard',
  nt_vikram: 'Person with a goatee',
  nt_priya: 'Person with a bob haircut',
  nt_sunita: 'Person with a shaved side',
  nt_sita: 'Person with a bun and a tie',
  nt_venkat: 'Person with long wavy hair',
};
export const AVATARS = [...Object.keys(PEOPLE), ...SHAPES];
export const avatarName = (id: string) => PEOPLE[id] ?? id.replace('avatar_', '');

