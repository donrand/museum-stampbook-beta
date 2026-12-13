const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/\s/g,'')
export function filterMuseums(items,query,pref){
 const key=normalize(query)
 return items.filter(x=>(!pref||x.pref===pref)&&normalize(x.name).includes(key))
}
