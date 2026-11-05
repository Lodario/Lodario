type OriginRequest = {url:string;headers:{get(name:string):string|null}};

/** Keep browser-origin checks consistent when Next reconstructs a different local hostname. */
export function isSameOrigin(request: OriginRequest): boolean {
  const origin=request.headers.get('origin');
  // Non-browser clients can omit Origin; endpoint authentication is still mandatory.
  if(origin===null)return true;
  try {
    const source=new URL(origin);
    const destination=new URL(request.url);
    if(!['http:','https:'].includes(source.protocol)||source.origin!==origin)return false;
    return source.origin===destination.origin
      || (source.protocol===destination.protocol&&source.host===request.headers.get('host'));
  } catch {return false;}
}
