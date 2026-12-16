const ascii=Array.from({length:95},(_,i)=>String.fromCharCode(32+i));
const extra='àâäãåæçéèêëîïôöõøùûüÿœÀÂÄÃÅÆÇÉÈÊËÎÏÔÖÕØÙÛÜŸŒáíóúñ¿¡ÁÍÓÚÑßẞ'+
  'ąęćłńśźżĄĘĆŁŃŚŹŻčďěňřšťůžČĎĚŇŘŠŤŮŽğışİĞŞ’–—';
const symbols=ascii.filter(c=>!/[A-Za-z]/.test(c)).concat([...'’“”–—«»']);
// Calibri shapes these Latin clusters in TextRenderer. Keep them out of
// the browser's single-letter alphabet and show individual review positions.
export const gdiClusters=['ff','tt',...['f','ff','t','tt'].flatMap(start=>
  [...(start[0]==='f'?'bhiíîïıjklt':'fiíîïı')].map(end=>start+end))];
export const alphabets={
  proportional:[...ascii,...extra,'ff','fi','fl','ffi','ffl'],
  cyrillic:[...symbols,...'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯҐЄІЇабвгдеёжзийклмнопрстуфхцчшщъыьэюяґєії№'],
  greek:[...symbols,...'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩΆΈΉΊΌΎΏΪΫαβγδεζηθικλμνξοπρσςτυφχψωάέήίόύώϊϋΐΰ·']
};
