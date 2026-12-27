/* Pichli baar jis role se login kiya tha, app dobara kholne par seedha wahi khule (is session mein sirf ek baar). */
(function(){ try{
  var role = localStorage.getItem('avrokRole');
  if(role && !sessionStorage.getItem('avrokAutoDone')){
    sessionStorage.setItem('avrokAutoDone','1');
    document.getElementById('roleGate').classList.add('hidden');
    if(role === 'customer'){ location.href = 'customer/'; }
    else if(role === 'manager' || role === 'employee'){ window.__avrokAutoRole = role; }
  }
}catch(e){} })();
