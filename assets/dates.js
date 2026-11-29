function isoLocal(d){
  d = d || new Date();
  const y = d.getFullYear(),
        m = String(d.getMonth() + 1).padStart(2, '0'),
        day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
};

export { isoLocal };
