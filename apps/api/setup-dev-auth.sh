#!/bin/bash
# Setup development authentication for Radicale
# Creates a test user with password "test" for development

USERS_FILE="./data/radicale/users"
mkdir -p ./data/radicale

# Check if htpasswd is available
if command -v htpasswd &> /dev/null; then
  echo "Creating test user 'test' with password 'test'..."
  
  # Check if file exists - if so, don't use -c (which creates new file)
  # Use -m for MD5 (simpler, no bcrypt dependency needed)
  if [ -f "$USERS_FILE" ]; then
    echo "Users file exists, updating..."
    htpasswd -m "$USERS_FILE" test <<EOF
test
test
EOF
  else
    echo "Creating new users file..."
    htpasswd -m -c "$USERS_FILE" test <<EOF
test
test
EOF
  fi
  
  echo ""
  echo "✓ User created: test / test"
  echo ""
  echo "Update your apps/web/.env.local with:"
  echo "  NEXT_PUBLIC_CALDAV_USERNAME=test"
  echo "  NEXT_PUBLIC_CALDAV_PASSWORD=test"
  echo ""
  echo "Then restart your dev server (pnpm dev)"
else
  echo "Error: htpasswd not found. Install it with:"
  echo "  brew install httpd  # macOS"
  echo "  or: sudo apt-get install apache2-utils  # Linux"
  echo ""
  echo "Alternatively, you can manually create the users file:"
  echo "  mkdir -p ./data/radicale"
  echo "  htpasswd -B -c ./data/radicale/users test"
  echo "  (when prompted, enter password: test)"
  exit 1
fi
