try{ if(sessionStorage.getItem('avrokSplashSeen')){ var _sp=document.getElementById('avrokSplash'); if(_sp) _sp.remove(); } else { sessionStorage.setItem('avrokSplashSeen','1'); } }catch(e){}
