// Copie este archivo como web/config.mjs y complete los valores de su proyecto.
// Supabase -> Project Settings -> API (o el botón "Connect"):
//   url:   Project URL, sin "/" al final
//   clave: la clave pública anon / publishable. NUNCA la service_role.
// La clave pública queda visible en el navegador: las políticas RLS de
// supabase/esquema.sql son las que limitan lo que puede hacer.
// Sin config.mjs (o con ?fuente=local en la URL) el panel usa datos de prueba.
export const supabase = {
  url: '',
  clave: '',
  acceso: 'clasico', // equipo exige inicio de sesión y web_puede_leer().
};
