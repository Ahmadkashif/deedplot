export const findings = [["ours", "The line in our deed holds"], ["theirs", "The line in the neighbor's deed holds"], ["changed", "A call was misread, and it is put right here"], ["field", "It needs field work or more records"], ["none", "There is no conflict to settle"]] as const;
export const checkWords = [["same", "I looked: the record says the same as here"], ["misread", "I looked: the record says something else"]] as const;
export const say = (l: readonly (readonly [string, string])[], k: string) => l.find(([c]) => c === k)?.[1] ?? k;
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** 2026-12-31 as December 31, 2026. */
export const long = (d: string) => { const [y, m, x] = d.split("-").map(Number); return m ? `${months[m - 1]} ${x}, ${y}` : d; };
export const limits = "This drawing puts the words of the deeds on paper. It is not a survey, it does not decide who owns the land, and no one has checked the corners on the ground. Which call controls is for the surveyor or attorney who signs to decide.";
