import ClientError from './ClientError';

// a request header past this is not a client, it is a flood
export const MAX_HEADER_LENGTH = 8192;

export const DELIM = '\r\n';

export const CHAR_CARRIAGE = '\r'.charCodeAt(0);
export const CHAR_NEWLINE = '\n'.charCodeAt(0);

export const ACK = 'ICY 200 OK';
export const ERR = 'ERROR 500';

export const ERR_INVALID_CLIENT = new ClientError('INVALID_CLIENT', 'Unable to determine client');
export const ERR_NO_MNT = new ClientError('NO_MNT', 'Missing mount point');
export const ERR_MNT_DENIED = new ClientError('MNT_DENIED', 'Mount point not served here');
export const ERR_MNT_CASTING = new ClientError('MNT_CASTING', 'Mount point is already casting');
export const ERR_BAD_PASSWORD = new ClientError('BAD_PASSWORD', 'Bad password');
export const ERR_TOO_MANY_LISTENERS = new ClientError('TOO_MANY_LISTENERS', 'Too many listeners coming from the same network');
export const ERR_HEADER_TOO_LONG = new ClientError('HEADER_TOO_LONG', 'Header too long');
