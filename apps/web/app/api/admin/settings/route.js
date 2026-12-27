import { DEFAULT_INSTITUTION_SETTINGS, ROLES } from '@profping/shared';
import { HttpError, getAdmin, readJson, requireUser, route } from '../../../../src/server/api';
import { validateSettings } from '../../../../src/lib/validateSettings';

export const GET = route(async (request) => {
  await requireUser(request);
  const snap = await getAdmin().db.ref('settings/institution').once('value');
  return { settings: snap.val() || DEFAULT_INSTITUTION_SETTINGS };
});

export const POST = route(async (request) => {
  await requireUser(request, [ROLES.PRINCIPAL]);
  const { settings, error } = validateSettings(await readJson(request));
  if (error) throw new HttpError(400, error);
  await getAdmin().db.ref('settings/institution').set(settings);
  return { settings, message: 'Institution settings updated.' };
});
