import { NextResponse, type NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const authDisabled = process.env.AUTH_DISABLED !== 'false';
  const token = request.cookies.get('token')?.value;
  const { pathname } = request.nextUrl;

  if (authDisabled) {
    if (pathname === '/login') {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
    return NextResponse.next();
  }

  if (pathname === '/login') {
    if (token) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
    return NextResponse.next();
  }

  if (!token) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};
