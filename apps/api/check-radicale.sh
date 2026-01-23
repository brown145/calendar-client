#!/bin/bash
# Check if Radicale is installed and provide helpful error message if not

# Function to find radicale executable
find_radicale() {
  # First, try if it's in PATH
  if command -v radicale &> /dev/null; then
    echo "radicale"
    return 0
  fi
  
  # Check common pipx installation location
  if [ -f "$HOME/.local/bin/radicale" ]; then
    echo "$HOME/.local/bin/radicale"
    return 0
  fi
  
  # Check direct pipx venv location
  if [ -f "$HOME/.local/pipx/venvs/radicale/bin/radicale" ]; then
    echo "$HOME/.local/pipx/venvs/radicale/bin/radicale"
    return 0
  fi
  
  # Check if it's available as a Python module
  if python3 -c "import radicale" 2>/dev/null; then
    echo "python3 -m radicale"
    return 0
  fi
  
  return 1
}

RADICALE_CMD=$(find_radicale)

if [ $? -eq 0 ]; then
  # Execute radicale with the config
  exec $RADICALE_CMD --config ./radicale-config
else
  echo "Error: Radicale is not installed or not found."
  echo ""
  echo "To install Radicale, choose one of the following methods:"
  echo ""
  echo "1. Using pipx (recommended):"
  echo "   pipx install radicale"
  echo ""
  echo "2. Using Homebrew (macOS):"
  echo "   brew install radicale"
  echo ""
  echo "3. Using pip in a virtual environment:"
  echo "   python3 -m venv venv"
  echo "   source venv/bin/activate"
  echo "   pip install radicale"
  echo ""
  exit 1
fi
