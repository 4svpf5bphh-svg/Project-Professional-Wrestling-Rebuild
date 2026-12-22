export const OWN_WORDS_LIMIT=140;
/** The words exactly as they will be printed, or null when they can't be. */
export function promoterOwnWords(value:unknown,limit=OWN_WORDS_LIMIT):string|null{
 if(typeof value!=="string")return null;
 const text=value.normalize("NFC").replace(/\s+/gu," ").trim();
 if([...text].length<2||[...text].length>limit)return null;
 if(/[\p{Cc}\p{Cs}\p{Co}\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069]/u.test(text)||!/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(text))return null;
 return /(?:https?:|www\.|\b[\w-]+\.(?:com|net|org|io|co|uk|gg|tv)\b)/i.test(text)?null:text;
}
