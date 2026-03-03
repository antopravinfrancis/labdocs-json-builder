# Step 1: Connect to the Lab

Open your browser and navigate to the dashboard.

## Access the Dashboard

```bash
ssh admin@{[lab_standard_ip]}
```

Enter the password: `{[lab_standard_password]}`

## Verify Connectivity

Run the following command to confirm you are connected:

```bash
ping -c 4 10.0.0.1
```

You should see output similar to:

```
PING 10.0.0.1 (10.0.0.1): 56 data bytes
64 bytes from 10.0.0.1: icmp_seq=0 ttl=64 time=1.234 ms
```

Once connected, proceed to ~~the old guide~~ the next step.
