// Original line illustrations for the guide.
const strokes={
 food:'M5 18H35Q34 32 20 32T5 18ZM15 35H25M20 18L35 4M26 18L37 9M10 14C15 10 7 9 12 5M17 13C22 9 14 8 19 4',
 culture:'M5 11Q20 1 35 11L20 35ZM10 9L20 35L15 7M30 9L20 35L25 7M10 20Q20 13 30 20M16 35L24 29M24 35L16 29',
 history:'M3 6Q20 10 37 6L35 11H5ZM6 17H34M12 11L10 35M28 11L30 35M20 11V17M7 35H13M27 35H33',
 parks:'M20 36V17M13 22L20 28L28 20M14 30C2 30 2 17 10 15C10 2 29 1 30 15C40 18 37 31 26 30M11 36H29',
 shops:'M7 14H33L36 35H4ZM14 18V11A6 6 0 0 1 26 11V18M15 26L20 22L25 26L20 30Z',
 views:'M3 32L19 11L35 32ZM11 22L16 20L20 23L23 19L27 22M25 11A6 6 0 1 1 30 17M9 36H31'
};
export function emblem(k){
 return '<svg aria-hidden="true" class="emblem" viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="currentColor" opacity=".1"/><path d="'+strokes[k]+'" stroke="currentColor" fill="none" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>'
}
export const passing='<div class="passing" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><b></b></div>';
