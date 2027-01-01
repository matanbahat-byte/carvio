// An experience threshold is a search signal, not a claim that a particular person qualifies.
export function campusSignal(title:string,level?:string,description=''){
 const d=description.replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/<[^>]*>/g,' ').replace(/&(?:amp;)?(?:nbsp|ndash|mdash|#160);/gi,' ').replace(/\s+/g,' ');
 const student=/\b(interns?|internships?|co-op|college aide|apprentice|trainee)\b/i.test(title);
 if(!student&&/\b(manager|supervisor|senior|director|principal|physician|chief|sr|II|III|lead|vp|staff engineer|president|head of)\b/i.test(title)&&!/\bjunior\b/i.test(title))return '';
 if(!student&&/\b(?:[3-9]|\d{2}|three|four|five|six|seven|eight|nine|ten)(?:\+|\s*[-–]\s*\d+)?\s*(?:years?|yrs?)\b.{0,50}\b(?:experience|working|in a|in the)\b/i.test(d.replace(/\b[012]\s*(?:-|–|to)\s*\d+/gi,'2')))return '';
 if(student||level==='Student')return 'Student / training';
 if(level==='Entry-Level'||/\b(graduates?|new grad|recent grad|early career|college grad|entry[- ]level|class of 2027|junior)\b/i.test(title))return 'Entry / graduate';
 if(level)return '';
 if(/\b(?:new|recent) (?:college |university )?graduates? (?:are )?(?:encouraged|welcome)|\bno (?:prior |previous )?(?:work |professional )?experience (?:is )?(?:necessary|required)/i.test(d))return 'Graduate welcome';
 const m=d.match(/\b(0|1|2|one|two)(?:\s*(?:\+|[-–]|to)\s*(?:[1-5])?)?\s*(?:years?|yrs?)\b(?:(?![.;]).){0,45}?\b(?:experience|working in)\b/i);
 if(m)return 'Experience minimum: '+(new Map([['one','1'],['two','2']]).get(m[1].toLowerCase())||m[1])+'y';
 return '';
}
