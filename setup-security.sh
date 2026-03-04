#!/bin/bash
# Security Setup Script for Lung Audio Annotation Tool

set -e

echo "==================================================================="
echo "  Lung Audio Annotation Tool - Security Setup"
echo "==================================================================="
echo ""

# Check if .env already exists
if [ -f .env ]; then
    echo "⚠️  .env file already exists!"
    read -p "Do you want to regenerate it? This will overwrite existing settings. (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo "Setup cancelled. Your existing .env file is unchanged."
        exit 0
    fi
fi

# Copy from example
echo "Creating .env from template..."
cp .env.example .env

# Generate secure SECRET_KEY
echo "Generating secure SECRET_KEY..."
SECRET_KEY=$(python3 -c "import secrets; print(secrets.token_urlsafe(32))")
sed -i.bak "s|SECRET_KEY=REPLACE_WITH_RANDOM_SECRET_KEY|SECRET_KEY=$SECRET_KEY|" .env

# Prompt for admin password
echo ""
echo "Please enter a secure admin password (min 8 characters):"
read -s ADMIN_PASSWORD
echo ""
echo "Confirm admin password:"
read -s ADMIN_PASSWORD_CONFIRM
echo ""

if [ "$ADMIN_PASSWORD" != "$ADMIN_PASSWORD_CONFIRM" ]; then
    echo "❌ Passwords don't match. Setup cancelled."
    exit 1
fi

if [ ${#ADMIN_PASSWORD} -lt 8 ]; then
    echo "❌ Password too short (min 8 characters). Setup cancelled."
    exit 1
fi

# Update admin password in .env
sed -i.bak "s|ADMIN_PASSWORD=REPLACE_WITH_STRONG_PASSWORD|ADMIN_PASSWORD=$ADMIN_PASSWORD|" .env

# Prompt for CORS origins
echo ""
echo "Enter allowed CORS origins (comma-separated):"
echo "Examples:"
echo "  Development: http://localhost:3000,http://localhost:5173"
echo "  Production: https://yourdomain.com"
echo ""
read -p "CORS origins: " CORS_ORIGINS

if [ -z "$CORS_ORIGINS" ]; then
    CORS_ORIGINS="http://localhost:3000,http://localhost:5173"
    echo "Using default: $CORS_ORIGINS"
fi

# Update CORS in .env
sed -i.bak "s|CORS_ORIGINS=http://localhost:3000,http://localhost:5173|CORS_ORIGINS=$CORS_ORIGINS|" .env

# Clean up backup file
rm -f .env.bak

echo ""
echo "✅ Security setup complete!"
echo ""
echo "Next steps:"
echo "  1. Review .env file for any additional configurations"
echo "  2. Read SECURITY.md for deployment guidelines"
echo "  3. Start the application:"
echo "     docker compose up --build"
echo ""
echo "Default admin username: admin"
echo "Your admin password: (as entered above)"
echo ""
echo "==================================================================="
