// Only recover failed catalog artwork. Never retry a failing fallback.
function recover(image){
  if(!image.matches?.('img.library-art')||image.dataset.recovered)return;
  image.dataset.recovered='true';
  image.removeAttribute('srcset');
  image.src='/multiplayer/covers/math-125.webp';
}
document.addEventListener('error',e=>recover(e.target),true);
for(const image of document.querySelectorAll('img.library-art'))if(image.complete&&!image.naturalWidth)recover(image);
