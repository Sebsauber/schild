const s = (self.browser || self.chrome).scripting;
const get = s.getRegisteredContentScripts.bind(s);
export const un = s.unregisterContentScripts.bind(s);
s.getRegisteredContentScripts = async f => (await get(f)).filter(x => !x.id.startsWith('schild'));
s.unregisterContentScripts = async f => {
  const ids = f?.ids ?? (await s.getRegisteredContentScripts()).map(x => x.id);
  if (ids.length) await un({ ids });
};
