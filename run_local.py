"""
GrocerIQ — Local Server & Browser Launcher
Run this script to launch GrocerIQ locally on your machine with 1 click.
No internet or cloud hosting required.
"""

import http.server
import socketserver
import webbrowser
import os
import sys

PORT = 8000
DIRECTORY = os.path.dirname(os.path.abspath(__file__))

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)
    
    def log_message(self, format, *args):
        # Quiet logging
        pass

def main():
    os.chdir(DIRECTORY)
    
    # Try preferred port, or fall back to an available one
    port = PORT
    httpd = None
    for attempt_port in range(PORT, PORT + 20):
        try:
            httpd = socketserver.TCPServer(("", attempt_port), Handler)
            port = attempt_port
            break
        except OSError:
            continue
            
    if not httpd:
        print("Could not bind to any port between 8000 and 8020.")
        sys.exit(1)

    url = f"http://localhost:{port}/frontend/"
    print("=" * 65)
    print("🛒  GrocerIQ — Smart Supermarket POS & Inventory Analytics")
    print("=" * 65)
    print(f"Server running locally at:  {url}")
    print(f"Opening your browser automatically...")
    print("Demo Logins:  admin / password123   or   cashier / password123")
    print("Press Ctrl + C in this terminal to shut down the local server.")
    print("=" * 65)

    webbrowser.open(url)

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping local server. Goodbye!")
        httpd.server_close()

if __name__ == "__main__":
    main()
