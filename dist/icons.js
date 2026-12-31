const d={
 gps:'<path d="M3.5 10.6 21 3l-7.6 17.5-2.2-7.7-7.7-2.2Z" fill="currentColor" stroke-width="1.45"/>',
 camera:'<path d="M4 6.5h3l2-3h6l2 3h3a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.5a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4.3"/>',
 photo:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m3 17 5-5 4 4 4-4 5 5"/><circle cx="15" cy="8" r="1.5"/>',
 pulse:'<path d="M2 12h5l2-8 5 16 3-8h5"/>',

 play:'<path d="M6 4v16l14-8Z" fill="currentColor"/>',pause:'<path d="M8 5v14M16 5v14" stroke-width="4"/>',replay:'<path d="M3 10a9 9 0 1 1 1 7M3 4v6h6"/>',places:'<path d="M3 5q9 3 18 0M5 7h14M7 7l-2 14M17 7l2 14M4 11h16M12 7v4"/>',
 explore:'<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5Z"/>',
 route:'<circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M9 6h8a3 3 0 0 1 0 6H7a3 3 0 0 0 0 6h8"/>',
 saved:'<path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4Z"/>',
 search:'<circle cx="10.8" cy="10.8" r="7.3"/><path d="m16.5 16.5 4.4 4.4"/>',
 globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
 time:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.6 2.4"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',
 full:'<path d="M4 9V5a1 1 0 0 1 1-1h4m6 0h4a1 1 0 0 1 1 1v4m0 6v4a1 1 0 0 1-1 1h-4m-6 0H5a1 1 0 0 1-1-1v-4"/>',
 layers:'<path d="m2 7 10-5 10 5-10 5Zm0 5 10 5 10-5M2 17l10 5 10-5"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.3"/>',
 back:'<path d="m14 6-6 6 6 6"/>',next:'<path d="m10 6 6 6-6 6"/>',down:'<path d="m6 9 6 6 6-6"/>',
 target:'<circle cx="12" cy="12" r="7.2"/><circle cx="12" cy="12" r="2.4"/><path d="M12 2v3m10 7h-3M12 22v-3M2 12h3"/>',
 swap:'<path d="M7 4v16m-4-4 4 4 4-4M17 20V4m-4 4 4-4 4 4"/>',
 walk:'<circle cx="14" cy="4" r="1.5"/><path d="M7 13V9l5-2 4 5h3M12 8l-2 6 4 2 2 5M9 17l-3 4"/>',
 share:'<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8 11 8-5m-8 7 8 5"/>',
 map:'<path d="m2 5 7-2 6 2 7-2v16l-7 2-6-2-7 2Zm7-2v16m6 2V5"/>',
 train:'<rect x="5" y="3" width="14" height="15" rx="4"/><path d="M5 11h14M8 18l-2 3m10-3 2 3M9 14h.2m5.6 0h.2M12 3v8"/>',
 ring:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/>'
};
export function icon(name,size=19){return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+d[name]+'</svg>'}
