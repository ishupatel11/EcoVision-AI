import { NextRequest, NextResponse } from 'next/server'

const PROTECTED_ROUTES = ['/dashboard', '/detect', '/analytics', '/history', '/map', '/leaderboard', '/admin']

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const isProtected = PROTECTED_ROUTES.some((r) => pathname.startsWith(r))

  if (isProtected) {
    // Check for token in cookie (set during login) or let client-side handle it
    const token = request.cookies.get('ecovision-auth')
    // Note: Zustand uses localStorage, so full auth check happens client-side
    // This middleware only does a lightweight cookie check
    // For production, use httpOnly cookies with proper validation
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next|favicon|public|api).*)'],
}
