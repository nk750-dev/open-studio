// Etiqueta flutuante "Layout X · trocar" — existe só enquanto a gente escolhe o visual.
// Depois da escolha, é só apagar este arquivo e a linha <script> que o chama.
const letra = location.pathname.match(/\/inicio\/([a-g])$/)?.[1]?.toUpperCase();
if (letra) {
  const a = document.createElement('a');
  a.href = '/inicio/escolher';
  a.textContent = `Layout ${letra} · trocar`;
  Object.assign(a.style, {
    position: 'fixed', right: '16px', bottom: '16px', zIndex: 9999, padding: '10px 16px', borderRadius: '999px',
    background: '#ffffff', color: '#111', font: '700 14px system-ui, sans-serif', textDecoration: 'none',
    boxShadow: '0 8px 24px rgba(0,0,0,.35)',
  });
  document.body.append(a);
}
