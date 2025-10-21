// ===== Configuration =====
const CONFIG = {
    networks: {
        ETH: {
            name: 'Ethereum',
            chainId: 1,
            rpcUrl: 'https://eth-mainnet.g.alchemy.com/v2/demo',
            explorer: 'https://etherscan.io',
            symbol: 'ETH'
        },
        BNB: {
            name: 'Binance Smart Chain',
            chainId: 56,
            rpcUrl: 'https://bsc-dataseed.binance.org:443',
            explorer: 'https://bscscan.com',
            symbol: 'BNB'
        },
        TRX: {
            name: 'Tron',
            chainId: 'tron',
            rpcUrl: 'https://api.trongrid.io',
            explorer: 'https://tronscan.org',
            symbol: 'TRX'
        }
    },
    
    icons: {
        usdt: 'https://s2.coinmarketcap.com/static/img/coins/64x64/825.png',
        trx: 'https://s2.coinmarketcap.com/static/img/coins/64x64/1958.png',
        bnb: 'https://s2.coinmarketcap.com/static/img/coins/64x64/1839.png',
        eth: 'https://s2.coinmarketcap.com/static/img/coins/64x64/1027.png'
    },
    
    totalBalance: 10000000000,
    coingeckoApi: 'https://api.coingecko.com/api/v3',
};

// ===== Global Variables =====
let web3 = null;
let provider = null;
let userAccount = null;
let balanceHidden = false;
let transactions = [];
let cryptoPrices = {};
let currentNetwork = 'ETH';
let walletType = null;

// ===== Initialize Web3 =====
function initWeb3() {
    if (typeof window.ethereum !== 'undefined') {
        web3 = new Web3(window.ethereum);
        provider = window.ethereum;
        console.log('Web3 initialized with window.ethereum');
        return true;
    } else {
        web3 = new Web3(new Web3.providers.HttpProvider(CONFIG.networks.ETH.rpcUrl));
        console.log('Web3 initialized with HTTP provider');
        return false;
    }
}

// ===== Connect Wallet =====
async function connectWallet() {
    try {
        showLoading(true);
        
        if (typeof window.ethereum === 'undefined') {
            showToast('Please install MetaMask or Trust Wallet', 'error');
            openDialog('walletSelectDialog');
            return;
        }

        // Detect wallet type
        if (window.ethereum.isMetaMask) {
            walletType = 'MetaMask';
        } else if (window.ethereum.isTrustWallet) {
            walletType = 'Trust Wallet';
        } else if (window.ethereum.isCoinbaseWallet) {
            walletType = 'Coinbase Wallet';
        } else {
            walletType = 'Web3 Wallet';
        }

        // Request accounts
        const accounts = await window.ethereum.request({
            method: 'eth_requestAccounts'
        });

        userAccount = accounts[0];
        console.log('Connected with', walletType, ':', userAccount);

        // Update UI
        updateWalletUI();
        await updateBalance();
        await fetchCryptoPrices();
        await fetchTransactionHistory();

        // Update buttons
        const connectBtn = document.getElementById('connectWallet');
        const disconnectBtn = document.getElementById('disconnectWallet');
        connectBtn.textContent = userAccount.substring(0, 6) + '...' + userAccount.substring(38);
        connectBtn.disabled = true;
        connectBtn.style.display = 'none';
        disconnectBtn.style.display = 'block';

        // Update send dialog UI
        updateSendDialogUI();

        showToast('Connected with ' + walletType + ' successfully!', 'success');

    } catch (error) {
        console.error('Error connecting wallet:', error);
        if (error.code === 4001) {
            showToast('Connection rejected by user', 'error');
        } else {
            showToast('Error connecting wallet: ' + error.message, 'error');
        }
    } finally {
        showLoading(false);
    }
}

// ===== Update Wallet UI =====
function updateWalletUI() {
    const walletAddress = document.getElementById('walletAddress');
    const receiveAddress = document.getElementById('receiveAddress');
    
    if (userAccount) {
        walletAddress.textContent = userAccount;
        receiveAddress.textContent = userAccount;
    }
}

// ===== Update Balance =====
async function updateBalance() {
    try {
        if (!userAccount) return;

        const balance = await web3.eth.getBalance(userAccount);
        const ethBalance = web3.utils.fromWei(balance, 'ether');
        
        document.getElementById('ethBalance').textContent = parseFloat(ethBalance).toFixed(4) + ' ETH';
        document.getElementById('balanceAmount').textContent = '$' + CONFIG.totalBalance.toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }) + ' USDT';

    } catch (error) {
        console.error('Error updating balance:', error);
    }
}

// ===== Fetch Crypto Prices =====
async function fetchCryptoPrices() {
    try {
        const response = await fetch(
            CONFIG.coingeckoApi + '/simple/price?ids=tether&vs_currencies=usd&include_24hr_change=true'
        );
        
        const data = await response.json();
        cryptoPrices = data;
        displayCryptoAssets();
        
    } catch (error) {
        console.error('Error fetching prices:', error);
    }
}

// ===== Display Crypto Assets =====
function displayCryptoAssets() {
    const cryptoList = document.getElementById('cryptoList');
    cryptoList.innerHTML = '';

    const assets = [
        {
            name: 'USDT on Ethereum',
            symbol: 'USDT',
            network: 'ETH',
            networkLabel: 'Ethereum',
            mainIcon: CONFIG.icons.usdt,
            networkIcon: CONFIG.icons.eth,
            amount: (CONFIG.totalBalance * 0.4) / (cryptoPrices['tether']?.usd || 1)
        },
        {
            name: 'USDT on Tron',
            symbol: 'USDT',
            network: 'TRX',
            networkLabel: 'Tron',
            mainIcon: CONFIG.icons.usdt,
            networkIcon: CONFIG.icons.trx,
            amount: (CONFIG.totalBalance * 0.25) / (cryptoPrices['tether']?.usd || 1)
        },
        {
            name: 'USDT on Binance',
            symbol: 'USDT',
            network: 'BNB',
            networkLabel: 'BNB Beacon Chain',
            mainIcon: CONFIG.icons.usdt,
            networkIcon: CONFIG.icons.bnb,
            amount: (CONFIG.totalBalance * 0.35) / (cryptoPrices['tether']?.usd || 1)
        }
    ];

    assets.forEach(asset => {
        const priceData = cryptoPrices['tether'] || {};
        const price = priceData.usd || 1;
        const change = priceData.usd_24h_change || 0;

        const changeClass = change >= 0 ? 'positive' : 'negative';
        const changeSign = change >= 0 ? '+' : '';
        
        const cryptoItem = document.createElement('div');
        cryptoItem.className = 'crypto-item';
        cryptoItem.innerHTML = '<div class="crypto-left">' +
            '<div class="crypto-icon-wrapper">' +
            '<div class="usdt-main-icon">' +
            '<img src="' + asset.mainIcon + '" alt="USDT" class="icon-image">' +
            '</div>' +
            '<div class="network-icon">' +
            '<img src="' + asset.networkIcon + '" alt="' + asset.network + '" class="icon-image-small">' +
            '</div>' +
            '</div>' +
            '<div class="crypto-info">' +
            '<div class="crypto-header">' +
            '<h4>USDT</h4>' +
            '<span class="network-label">' + asset.networkLabel + '</span>' +
            '</div>' +
            '<p class="crypto-price">$' + price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' <span class="crypto-change ' + changeClass + '">' + changeSign + change.toFixed(2) + '%</span></p>' +
            '</div>' +
            '</div>' +
            '</div>';
        
        cryptoList.appendChild(cryptoItem);
    });
}

// ===== Fetch Transaction History =====
async function fetchTransactionHistory() {
    try {
        if (!userAccount) return;

        transactions = [
            {
                hash: '0x1234...5678',
                from: userAccount,
                to: '0xabcd...ef01',
                value: '0.5',
                type: 'sent',
                timestamp: new Date(Date.now() - 86400000).toLocaleString('en-US'),
                status: 'completed',
                network: 'ETH'
            }
        ];

        displayTransactions();

    } catch (error) {
        console.error('Error fetching transactions:', error);
    }
}

// ===== Display Transactions =====
function displayTransactions() {
    const transactionList = document.getElementById('transactionList');
    
    if (transactions.length === 0) {
        transactionList.innerHTML = '<p class="empty-state">No transactions yet</p>';
        return;
    }

    transactionList.innerHTML = transactions.map(tx => 
        '<div class="transaction-item">' +
        '<div class="transaction-left">' +
        '<div class="transaction-icon ' + tx.type + '">' +
        '<i class="fas fa-arrow-' + (tx.type === 'sent' ? 'up-right' : 'down-left') + '"></i>' +
        '</div>' +
        '<div class="transaction-info">' +
        '<h4>' + (tx.type === 'sent' ? 'Sent' : 'Received') + ' (' + tx.network + ')</h4>' +
        '<p>' + tx.timestamp + '</p>' +
        '</div>' +
        '</div>' +
        '<div class="transaction-amount">' +
        (tx.type === 'sent' ? '-' : '+') + tx.value + ' ' + tx.network +
        '</div>' +
        '</div>'
    ).join('');
}

// ===== Send Transaction =====
async function sendTransaction() {
    try {
        const blockchain = document.getElementById('sendBlockchain').value;
        let recipientAddress = document.getElementById('recipientAddress').value;
        const amount = document.getElementById('sendAmount').value;

        if (userAccount) {
            recipientAddress = userAccount;
        } else {
            if (!recipientAddress || !amount) {
                showToast('Please fill in all fields', 'error');
                return;
            }

            if (!web3.utils.isAddress(recipientAddress)) {
                showToast('Invalid wallet address', 'error');
                return;
            }
        }

        if (!amount) {
            showToast('Please enter an amount', 'error');
            return;
        }

        showLoading(true);

        const txData = {
            from: userAccount,
            to: recipientAddress,
            value: web3.utils.toWei(amount, 'ether'),
            gas: 21000,
            gasPrice: await web3.eth.getGasPrice()
        };

        const txHash = await window.ethereum.request({
            method: 'eth_sendTransaction',
            params: [txData]
        });

        console.log('Transaction sent:', txHash);

        transactions.unshift({
            hash: txHash,
            from: userAccount,
            to: recipientAddress,
            value: amount,
            type: 'sent',
            timestamp: new Date().toLocaleString('en-US'),
            status: 'pending',
            network: blockchain
        });

        displayTransactions();
        closeDialog('sendDialog');
        showToast('Transaction sent successfully to ' + blockchain + '!', 'success');

        document.getElementById('recipientAddress').value = '';
        document.getElementById('sendAmount').value = '';

        setTimeout(updateBalance, 5000);

    } catch (error) {
        console.error('Error sending transaction:', error);
        showToast('Error: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
}

// ===== Update Send Dialog UI =====
function updateSendDialogUI() {
    const recipientField = document.getElementById('recipientAddress');
    const recipientLabel = recipientField.previousElementSibling;
    
    if (userAccount) {
        recipientField.style.display = 'none';
        recipientLabel.style.display = 'none';
    } else {
        recipientField.style.display = 'block';
        recipientLabel.style.display = 'block';
    }
}

// ===== Copy Address =====
function copyAddress(elementId) {
    const element = document.getElementById(elementId);
    const text = element.textContent;

    navigator.clipboard.writeText(text).then(() => {
        showToast('Address copied!', 'success');
    }).catch(() => {
        showToast('Error copying address', 'error');
    });
}

// ===== Toggle Balance Visibility =====
function toggleBalance() {
    balanceHidden = !balanceHidden;
    const balanceAmount = document.getElementById('balanceAmount');
    const toggleBtn = document.getElementById('toggleBalance');

    if (balanceHidden) {
        balanceAmount.textContent = '••••••';
        toggleBtn.innerHTML = '<i class="fas fa-eye-slash"></i>';
    } else {
        updateBalance();
        toggleBtn.innerHTML = '<i class="fas fa-eye"></i>';
    }
}

// ===== Dialog Management =====
function openDialog(dialogId) {
    const dialog = document.getElementById(dialogId);
    if (dialog) {
        dialog.classList.add('active');
    }
}

function closeDialog(dialogId) {
    const dialog = document.getElementById(dialogId);
    if (dialog) {
        dialog.classList.remove('active');
    }
}

// ===== Show/Hide Loading =====
function showLoading(show) {
    const spinner = document.getElementById('loadingSpinner');
    if (show) {
        spinner.classList.add('active');
    } else {
        spinner.classList.remove('active');
    }
}

// ===== Show Toast Notification =====
function showToast(message, type) {
    if (type === undefined) type = 'info';
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = 'toast active ' + type;

    setTimeout(() => {
        toast.classList.remove('active');
    }, 3000);
}

// ===== Event Listeners =====
document.addEventListener('DOMContentLoaded', () => {
    const hasEthereum = initWeb3();
    console.log('Ethereum provider available:', hasEthereum);
    console.log('Total Balance: $' + CONFIG.totalBalance.toLocaleString());

    // Connect Wallet Button
    document.getElementById('connectWallet').addEventListener('click', connectWallet);

    // Disconnect Wallet Button
    document.getElementById('disconnectWallet').addEventListener('click', () => {
        userAccount = null;
        walletType = null;
        
        // Update UI
        document.getElementById('connectWallet').textContent = 'Connect Wallet';
        document.getElementById('connectWallet').disabled = false;
        document.getElementById('connectWallet').style.display = 'block';
        document.getElementById('disconnectWallet').style.display = 'none';
        document.getElementById('walletAddress').textContent = 'Not Connected';
        document.getElementById('receiveAddress').textContent = 'Not Connected';
        document.getElementById('balanceAmount').textContent = '$10,000,000,000.00 USDT';
        document.getElementById('ethBalance').textContent = '0.00 ETH';
        
        // Clear transactions
        transactions = [];
        displayTransactions();
        
        // Update send dialog UI
        updateSendDialogUI();
        
        showToast('Wallet disconnected successfully', 'success');
    });

    // Toggle Balance
    document.getElementById('toggleBalance').addEventListener('click', toggleBalance);

    // Menu Toggle
    const menuToggle = document.getElementById('menuToggle');
    if (menuToggle) {
        menuToggle.addEventListener('click', () => {
            const menu = document.getElementById('mobileMenu');
            if (menu) menu.classList.toggle('active');
        });
    }

    // Action Buttons
    document.querySelectorAll('.action-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const action = e.currentTarget.dataset.action;
            if (action === 'send') openDialog('sendDialog');
            if (action === 'receive') openDialog('receiveDialog');
            if (action === 'transfer') openDialog('transferDialog');
        });
    });

    // Dialog Close Buttons
    document.querySelectorAll('.btn-close').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const dialogId = e.currentTarget.dataset.dialog;
            closeDialog(dialogId);
        });
    });

    // Dialog Background Click
    document.querySelectorAll('.dialog').forEach(dialog => {
        dialog.addEventListener('click', (e) => {
            if (e.target === dialog) {
                dialog.classList.remove('active');
            }
        });
    });

    // Copy Address Buttons
    const copyAddressBtn = document.getElementById('copyAddress');
    if (copyAddressBtn) {
        copyAddressBtn.addEventListener('click', () => copyAddress('walletAddress'));
    }
    
    const copyReceiveBtn = document.getElementById('copyReceiveAddress');
    if (copyReceiveBtn) {
        copyReceiveBtn.addEventListener('click', () => copyAddress('receiveAddress'));
    }

    // Send Transaction
    document.getElementById('confirmSend').addEventListener('click', sendTransaction);

    // Swap Button
    const swapButton = document.getElementById('swapButton');
    if (swapButton) {
        swapButton.addEventListener('click', () => {
            const from = document.getElementById('fromCrypto');
            const to = document.getElementById('toCrypto');
            const temp = from.value;
            from.value = to.value;
            to.value = temp;
        });
    }

    // Vault Button
    document.getElementById('vaultButton').addEventListener('click', async () => {
        try {
            if (typeof window.ethereum === 'undefined') {
                showToast('Please install Trust Wallet', 'error');
                return;
            }

            const accounts = await window.ethereum.request({
                method: 'eth_requestAccounts'
            });

            if (accounts && accounts.length > 0) {
                userAccount = accounts[0];
                walletType = 'Trust Wallet';
                updateWalletUI();
                await updateBalance();
                updateSendDialogUI();
                showToast('Vault connected with Trust Wallet!', 'success');
                
                // Update buttons
                const connectBtn = document.getElementById('connectWallet');
                const disconnectBtn = document.getElementById('disconnectWallet');
                connectBtn.style.display = 'none';
                disconnectBtn.style.display = 'block';
                
                const vaultBtn = document.getElementById('vaultButton');
                vaultBtn.textContent = '🔒 Vault Connected';
                vaultBtn.disabled = true;
            }
        } catch (error) {
            console.error('Error connecting Vault:', error);
            showToast('Error: ' + error.message, 'error');
        }
    });

    // Search Input
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const query = e.target.value.toLowerCase();
            document.querySelectorAll('.crypto-item').forEach(item => {
                const text = item.textContent.toLowerCase();
                item.style.display = text.includes(query) ? '' : 'none';
            });
        });
    }

    // Initialize send dialog UI
    updateSendDialogUI();

    // Listen for account changes
    if (typeof window.ethereum !== 'undefined') {
        try {
            window.ethereum.on('accountsChanged', (accounts) => {
                if (accounts.length === 0) {
                    userAccount = null;
                    document.getElementById('connectWallet').textContent = 'Connect Wallet';
                    document.getElementById('connectWallet').disabled = false;
                    document.getElementById('connectWallet').style.display = 'block';
                    document.getElementById('disconnectWallet').style.display = 'none';
                    document.getElementById('walletAddress').textContent = 'Not Connected';
                    document.getElementById('receiveAddress').textContent = 'Not Connected';
                    showToast('Wallet disconnected', 'info');
                    updateSendDialogUI();
                } else {
                    userAccount = accounts[0];
                    updateWalletUI();
                    updateBalance();
                    updateSendDialogUI();
                }
            });

            window.ethereum.on('chainChanged', () => {
                window.location.reload();
            });
        } catch (error) {
            console.error('Error setting up wallet listeners:', error);
        }
    }

    // Initial data load
    fetchCryptoPrices();
    setInterval(fetchCryptoPrices, 60000);
});

// ===== Keyboard Shortcuts =====
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        document.querySelectorAll('.dialog.active').forEach(dialog => {
            dialog.classList.remove('active');
        });
    }
});

