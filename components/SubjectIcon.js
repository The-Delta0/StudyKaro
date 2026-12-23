import { Atom, BookOpen, Briefcase, Calculator, Cpu, Dna, Feather, FlaskConical, Globe2, HeartPulse, Landmark, Languages, Laptop, Leaf, Music, Palette, Scale, Shapes } from "lucide-react";

// A recognisable icon for each subject, picked from its name.
const RULES = [
  [/physic/i, Atom], [/chem/i, FlaskConical], [/bio|life/i, Dna], [/math|algebra|geometry|arithmetic|number/i, Calculator],
  [/english|literature|reading|phonics|grammar/i, Feather], [/hindi|arabic|french|urdu|malayalam|tamil|german|spanish|sanskrit|language/i, Languages],
  [/history/i, Landmark], [/geog/i, Globe2], [/civic|politic|law/i, Scale], [/econ|business|account|commerce/i, Briefcase],
  [/computer|coding|ict|it\b/i, Laptop], [/robot|ai\b|tech/i, Cpu], [/art|draw|craft/i, Palette], [/music/i, Music],
  [/evs|environment|nature/i, Leaf], [/p\.?e\.?|physical|health|sport/i, HeartPulse], [/science/i, FlaskConical], [/shape|colour|color|play/i, Shapes],
];
export const iconFor = (name = "") => RULES.find(([re]) => re.test(name))?.[1] || BookOpen;

export default function SubjectIcon({ name, size = 18, className = "" }) {
  const Icon = iconFor(name);
  return <Icon size={size} className={className} aria-hidden="true" />;
}
