#!/bin/bash
dockerPath=`which docker`
if [ $? = 1 ]; then
    echo ""
    echo "ERROR: Docker doesn't appear to be installed."
    echo ""
    exit 1
fi
dockerVersion=`docker version`
if [ $? = 1 ]; then
    echo ""
    echo "ERROR: Docker isn't running"
    echo "Please start docker and then run this command again"
    echo ""
    exit 1
fi

labdocsContainer='labdocs-json'
docker rm -f labdocs-json 2>/dev/null
docker run --rm --name labdocs-json -v "${PWD}":/documents ${labdocsContainer}
if [ $? = 0 ]; then
    echo ""
    echo "Build complete. Output is in ./json"
else
    echo ""
    echo "*** Build failed. Check the output above for errors ***"
fi
echo ""
